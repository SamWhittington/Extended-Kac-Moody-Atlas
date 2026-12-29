import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
  type IUniform,
  type Scene,
} from 'three';
import { apply, inverse3, type Vec } from '../../math/forms';
import { Rolling } from '../../math/rolling';
import type { Navigation } from '../disk/navigation';
import { ballShader, patchVertex, trailShader, trailVertex } from './ballShader';
import type { Relief } from './relief';
import type { Pair, Tilt } from './Tilt';

/** Points of the trail, and the time between two of them (ms). */
const POINTS = 400;
const EVERY = 8;
/** Half the width of the trail (CSS pixels). */
const WIDTH = 4;
/** Inradii of the chamber that the ball rolls in a second where its kinetic energy is ½ level. */
const PACE = 1.6;
/** The radius of the ball in inradii, and the largest in units of length of the model. */
const SIZE = 0.25;
const LARGEST = 0.075;
/** So many radii about the ball its shadow and its image reach. */
const ABOUT = 5;

/** The energy of a ball, the part of it that is kinetic, and whether the ball has got away. */
export interface BallState {
  energy: number;
  kinetic: number;
  gone: boolean;
}

/** Where the picture is on the screen: the centre of the disk and its radius, in CSS pixels. */
interface Frame {
  cx: number;
  cy: number;
  scale: number;
  width: number;
  height: number;
}

/** A ball that rolls in the potential, and its trail. Places are in Navigation.absolute. */
export class Ball {
  private rolling: Rolling | null = null;
  private trail: { x: Vec; V: number }[] = [];
  private due = 0;
  private readonly corners = new BufferAttribute(new Float32Array(6 * POINTS), 3);
  private readonly spots = new BufferAttribute(new Float32Array(6 * POINTS), 3);
  private readonly ribbon: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly ball: Mesh<BufferGeometry, ShaderMaterial>;

  constructor(
    scene: Scene,
    private readonly uniforms: Record<string, IUniform>,
  ) {
    const [patch, sphere] = [new Vector4(), new Vector4()];
    Object.assign(uniforms, { uPatch: { value: patch }, uBall: { value: sphere } });
    const strip = new BufferGeometry()
      .setAttribute('position', this.corners)
      .setAttribute('spot', this.spots)
      .setIndex(
        Array.from({ length: POINTS - 1 }, (_, n) =>
          [0, 1, 2, 2, 1, 3].map((k) => 2 * n + k),
        ).flat(),
      );
    this.ribbon = new Mesh(strip, this.material(trailVertex, trailShader));
    this.ball = new Mesh(new PlaneGeometry(2, 2), this.material(patchVertex, ballShader));
    for (const mesh of [this.ribbon, this.ball]) {
      mesh.frustumCulled = false;
      scene.add(mesh);
    }
    this.clear();
  }

  get state(): BallState | null {
    const { rolling } = this;
    return rolling && { energy: rolling.energy, kinetic: rolling.kinetic, gone: rolling.gone };
  }

  /** Whether it has anywhere to go. */
  get rolls(): boolean {
    return this.rolling !== null && !this.rolling.gone && this.rolling.energy > 0;
  }

  /** Let go of a ball, at rest. */
  drop(relief: Relief, place: Vec): void {
    this.rolling = new Rolling(relief.landscape.disk, relief.potential, place);
    this.trail = [{ x: place, V: this.rolling.value }];
    this.due = 0;
    this.ribbon.visible = this.ball.visible = true;
  }

  /** The ground has changed under it. */
  reshape(relief: Relief): void {
    if (!this.rolling) return;
    const { place, velocity } = this.rolling;
    this.rolling = new Rolling(relief.landscape.disk, relief.potential, place, velocity);
    for (const point of this.trail) point.V = relief.value(point.x);
  }

  clear(): void {
    this.rolling = null;
    this.ribbon.visible = this.ball.visible = false;
  }

  dispose(): void {
    for (const { geometry, material } of [this.ribbon, this.ball]) {
      geometry.dispose();
      material.dispose();
    }
  }

  /** Go on for so many milliseconds. */
  run(ms: number, relief: Relief): void {
    const { rolling } = this;
    if (!rolling) return;
    const rate = (PACE * relief.inradius) / Math.sqrt(relief.level) / 1000;
    for (this.due += ms; this.due >= EVERY; this.due -= EVERY) {
      rolling.run(EVERY * rate);
      this.trail.push({ x: rolling.place, V: rolling.value });
    }
    this.trail = this.trail.slice(-POINTS);
  }

  /** Set the ball and its trail in the picture. */
  place(relief: Relief, nav: Navigation, tilt: Tilt, frame: Frame): void {
    const { rolling, trail } = this;
    if (!rolling) return;
    const back = inverse3(nav.absolute);
    const spots = trail.map(({ x, V }) => relief.spot(apply(back, x), V));
    const shown = spots.map((spot) => tilt.project(spot));
    const wide = WIDTH / frame.scale;
    shown.forEach((p, k) => {
      const [a, b] = [shown[Math.max(k - 1, 0)], shown[Math.min(k + 1, shown.length - 1)]];
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const across = wide / (Math.hypot(dx, dy) || 1);
      const fresh = (k + POINTS - shown.length) / POINTS;
      for (const side of [0, 1]) {
        const s = (2 * side - 1) * across;
        this.corners.setXYZ(2 * k + side, p[0] - s * dy, p[1] + s * dx, fresh);
        this.spots.setXYZ(2 * k + side, ...(spots[k] as [number, number, number]));
      }
    });
    this.corners.needsUpdate = this.spots.needsUpdate = true;
    this.ribbon.geometry.setDrawRange(0, 6 * (shown.length - 1));

    const { spot, normal } = relief.standing(apply(back, rolling.place), nav);
    const radius = Math.min(SIZE * relief.inradius, LARGEST) * relief.unit(spot);
    const centre = spot.map((c, a) => c + radius * normal[a]);
    this.uniforms.uBall.value.set(...centre, radius);
    const at = tilt.project(centre);
    const { cx, cy, scale, width, height } = frame;
    const clip = ([x, y]: Pair): Pair => [
      (2 * (cx + scale * x)) / width - 1,
      1 - (2 * (cy - scale * y)) / height,
    ];
    const reach = ABOUT * radius;
    this.uniforms.uPatch.value.set(
      ...clip([at[0] - reach, at[1] - reach]),
      ...clip([at[0] + reach, at[1] + reach]),
    );
  }

  private material(vertexShader: string, fragmentShader: string): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      side: DoubleSide,
      depthTest: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
  }
}
