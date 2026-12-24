import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataArrayTexture,
  HalfFloatType,
  Mesh,
  NearestFilter,
  OrthographicCamera,
  RGBAFormat,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
} from 'three';
import type { DiskScene, Drum } from '../../engine/api';
import { apply, type Mat, type Vec } from '../../math/forms';
import { orbitColour } from '../../theme';
import { vertexShader } from '../disk/folding';
import type { Point } from '../disk/gestures';
import { fromCentre } from '../disk/navigation';
import { PlaneView, planeUniforms } from '../disk/PlaneView';
import { MAX_LAYERS, sumShader, waveShader } from './shader';
import { gainOf, packet, type Packet, type Superposition } from './waves';

/** What is shown: one standing wave, two that beat, or a packet. */
export type Motion =
  | { mode: 'wave'; level: number }
  | { mode: 'mix'; level: number; other: number }
  | { mode: 'packet'; angle: number; pace: number };

/** One wave turns into the next in this time (ms). */
const CHANGE_MS = 280;
/** Units of length a packet travels per second at speed 1, and seconds of a beat. */
const TRAVEL = 0.32;
const BEAT = 7;

/**
 * The quantum billiard: a wave on the table of a rank-3 group and its images under the group.
 * The waves of the drum are added up on the graphics card in the coordinates of its patches,
 * which costs little, and the picture looks the sum up.
 */
export class QuantumRenderer {
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader: waveShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      ...planeUniforms(),
      uSum: { value: null },
      uPatch: { value: new Vector2(1, 1) },
      uPatches: { value: 0 },
      uVertex: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uAcross: { value: [new Vector4(), new Vector4(), new Vector4()] },
      uWaist: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uGain: { value: 1 },
      uOmega: { value: 1 },
      uWalls: { value: 0 },
      uDensity: { value: 0 },
      uPacket: { value: 0 },
      uWall: { value: [new Color(), new Color(), new Color()] },
    },
  });
  private readonly plane: PlaneView;
  private readonly adder = new ShaderMaterial({
    vertexShader,
    fragmentShader: sumShader,
    depthTest: false,
    uniforms: {
      uWaves: { value: null },
      uLayers: { value: 0 },
      uRe: { value: Array.from({ length: MAX_LAYERS }, () => new Vector4()) },
      uIm: { value: Array.from({ length: MAX_LAYERS }, () => new Vector4()) },
    },
  });
  private readonly sumScene = new Scene();
  private readonly sumCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sum: WebGLRenderTarget | null = null;
  private disk: DiskScene | null = null;
  private drum: Drum | null = null;
  private motion: Motion = { mode: 'wave', level: 0 };
  /** Where a packet was dropped, and the matrix that carried the view there into the chamber. */
  private from: { z: [number, number]; x: Vec; into: Mat } | null = null;
  private state: Superposition | null = null;
  /** The wave before the last change of level, turning into the present one. */
  private before: { state: Superposition; since: number } | null = null;
  private time = 0;
  private last: number | null = null;
  private playing = true;
  private speed = 1;

  constructor(host: HTMLElement) {
    this.plane = new PlaneView(
      host,
      this.material,
      {
        draw: () => this.draw(),
        tap: (at) => this.drop(at),
        reset: () => {
          this.from = null;
          this.restart();
        },
      },
      { adaptive: true },
    );
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    const mesh = new Mesh(quad, this.adder);
    mesh.frustumCulled = false;
    this.sumScene.add(mesh);
  }

  /** Show a table and its waves. */
  show(disk: DiskScene, drum: Drum): void {
    const same = this.disk !== null && this.disk.covectors.join() === disk.covectors.join();
    this.disk = disk;
    this.drum = drum;
    if (!same) {
      this.plane.show(disk, {
        centre: Array.from(drum.centre),
        // The triangles of the Euclidean plane are all alike: show fewer, larger.
        zoom: disk.geometry === 'euclidean' ? 1.8 : 1,
      });
      this.from = null;
    }
    const u = this.material.uniforms;
    for (let i = 0; i < 3; i++) {
      u.uWall.value[i].set(orbitColour(disk.orbits[i]));
      u.uWaist.value[i].fromArray(
        drum.waists.length > 3 * i ? drum.waists.slice(3 * i) : [0, 0, 0],
      );
    }
    drum.patches.forEach((p, n) => {
      const [i, j] = [0, 1, 2].filter((k) => k !== p.vertex);
      u.uVertex.value[n].set(i, j, p.vertex);
      u.uAcross.value[n].set(p.middle, ...p.end, p.meets ? 1 : 0);
    });
    const [width, height] = drum.size;
    u.uPatch.value.set(width, height);
    u.uPatches.value = drum.patches.length;

    const layers = Math.ceil(drum.energies.length / 4);
    const waves = new DataArrayTexture(drum.waves, width, height * drum.patches.length, layers);
    waves.format = RGBAFormat;
    waves.type = HalfFloatType;
    waves.needsUpdate = true;
    this.adder.uniforms.uWaves.value?.dispose();
    this.adder.uniforms.uWaves.value = waves;
    this.adder.uniforms.uLayers.value = layers;
    this.sum?.dispose();
    this.sum = new WebGLRenderTarget(width, height * drum.patches.length, {
      format: RGFormat,
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    });
    u.uSum.value = this.sum.texture;
    this.before = null;
    this.restart();
    this.plane.stage.recalibrate();
  }

  setMotion(motion: Motion): void {
    // From one standing wave to another the picture turns over smoothly.
    const smooth = this.motion.mode === 'wave' && motion.mode === 'wave' && this.state;
    this.before = smooth && !still() ? { state: this.state!, since: performance.now() } : null;
    this.motion = motion;
    this.restart();
  }

  setPlaying(on: boolean, speed: number): void {
    this.playing = on;
    this.speed = speed;
    this.last = null;
    this.plane.stage.invalidate();
  }

  setLook(density: boolean, walls: boolean): void {
    this.material.uniforms.uDensity.value = density ? 1 : 0;
    this.material.uniforms.uWalls.value = walls ? 1 : 0;
    this.plane.stage.invalidate();
  }

  dispose(): void {
    this.adder.uniforms.uWaves.value?.dispose();
    this.sum?.dispose();
    this.sumScene.traverse((o) => o instanceof Mesh && o.geometry.dispose());
    this.adder.dispose();
    this.plane.dispose();
  }

  /** A packet starts where the plane is tapped, in the chamber that is there. */
  private drop(at: Point): void {
    const { nav } = this.plane;
    if (this.motion.mode !== 'packet' || !nav) return;
    const z = this.plane.toDisk(at);
    if (this.disk!.geometry !== 'euclidean' && Math.hypot(...z) > 0.98) return;
    this.from = { z, ...nav.locate(z) };
    this.restart();
  }

  /** The start of a packet and the direction seen there at an angle (degrees). */
  private heading(angle: number): Pick<Packet, 'at' | 'towards'> {
    const a = (angle * Math.PI) / 180;
    const step = [1e-4 * Math.cos(a), 1e-4 * Math.sin(a)];
    const { from } = this;
    if (!from) {
      const { centre, geometry } = this.drum!;
      // The direction seen at the centre of the screen when the table is there.
      return {
        at: Array.from(centre),
        towards: apply(fromCentre(geometry, Array.from(centre)), [0, ...step]),
      };
    }
    const { nav } = this.plane;
    const [y, next] = [from.z, [from.z[0] + step[0], from.z[1] + step[1]] as [number, number]].map(
      (z) => nav!.lift(z),
    );
    return {
      at: from.x,
      towards: apply(
        from.into,
        next.map((c, i) => c - y[i]),
      ),
    };
  }

  private restart(): void {
    const { drum, motion } = this;
    this.time = 0;
    this.last = null;
    if (!drum) return;
    const top = drum.energies.length - 1;
    const unit = (levels: number[]): Superposition => {
      const re = new Float64Array(top + 1);
      for (const n of levels) re[Math.min(n, top)] += 1 / Math.sqrt(levels.length);
      return { re, im: new Float64Array(top + 1) };
    };
    if (motion.mode === 'packet') {
      this.state = packet(drum, this.disk!, { pace: motion.pace, ...this.heading(motion.angle) });
    } else this.state = unit(motion.mode === 'mix' ? [motion.level, motion.other] : [motion.level]);
    const u = this.material.uniforms;
    u.uGain.value = gainOf(drum, motion.mode);
    u.uPacket.value = motion.mode === 'packet' ? 1 : 0;
    u.uOmega.value =
      motion.mode === 'packet'
        ? drum.frequencies[top] * 0.8
        : drum.frequencies[
            Math.min(
              top,
              motion.mode === 'mix' ? Math.max(motion.level, motion.other) : motion.level,
            )
          ];
    this.plane.stage.invalidate();
  }

  private draw(): boolean {
    const { state, drum } = this;
    if (!state || !drum || !this.sum) return false;
    const gliding = this.plane.update();
    const now = performance.now();
    const moving = this.motion.mode !== 'wave' && this.playing && !still();
    if (moving && this.last !== null) {
      this.time += this.speed * Math.min(0.05, (now - this.last) / 1000);
    }
    this.last = moving ? now : null;
    const changing = this.superpose(state, drum, now);

    const { renderer } = this.plane.stage;
    renderer.setRenderTarget(this.sum);
    renderer.render(this.sumScene, this.sumCamera);
    renderer.setRenderTarget(null);
    this.plane.render();
    return gliding || moving || changing;
  }

  /** The parts of the standing waves at this moment; true while a change of level is under way. */
  private superpose(state: Superposition, drum: Drum, now: number): boolean {
    const { uRe, uIm } = this.adder.uniforms;
    const { frequencies } = drum;
    // A packet moves at unit speed. Two waves are seen in step with the first, so that only the
    // beat is left, one in BEAT seconds.
    let [rate, base] = [TRAVEL, 0];
    if (this.motion.mode === 'mix') {
      const [a, b] = [this.motion.level, this.motion.other].map(
        (n) => frequencies[Math.min(n, frequencies.length - 1)],
      );
      base = a;
      rate = Math.abs(b - a) > 1e-6 ? (2 * Math.PI) / (BEAT * Math.abs(b - a)) : 0;
    } else if (this.motion.mode === 'wave') rate = 0;
    const t = this.time * rate;
    const part = this.before ? Math.min(1, (now - this.before.since) / CHANGE_MS) : 1;
    const [old, fresh] = [Math.cos((part * Math.PI) / 2), Math.sin((part * Math.PI) / 2)];
    for (let n = 0; n < frequencies.length; n++) {
      const angle = -(frequencies[n] - base) * t;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      let re = state.re[n] * c - state.im[n] * s;
      let im = state.re[n] * s + state.im[n] * c;
      if (this.before && part < 1) {
        re = fresh * re + old * this.before.state.re[n];
        im = fresh * im + old * this.before.state.im[n];
      }
      uRe.value[n >> 2].setComponent(n & 3, re);
      uIm.value[n >> 2].setComponent(n & 3, im);
    }
    if (part >= 1) this.before = null;
    return this.before !== null;
  }
}

/** Whether the reader asked for less motion. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
