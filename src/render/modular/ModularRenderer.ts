import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  Mesh,
  OrthographicCamera,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  Vector2,
} from 'three';
import type { ThetaFactor, ThetaTables } from '../../engine/api';
import type { Complex } from '../../math/theta';
import { Gestures, type Point } from '../disk/gestures';
import { Stage } from '../stage';
import { approachFrom, glide, Window, type Approach } from './frame';
import { fragmentShader, vertexShader } from './shader';

export interface ModularPicture {
  /** The Poincaré disk, or the rosette in which q = z^petals. */
  disk: boolean;
  petals: number;
  /** Θ/η^rank in place of Θ. */
  character: boolean;
  zeros: boolean;
}

/** The point of the upper half plane under the pointer, and where the pointer is (CSS pixels). */
export interface ModularHover {
  tau: Complex;
  x: number;
  y: number;
  width: number;
}

/** Disk radius as a fraction of the smaller side of the free area. */
const FIT = 0.46;
const MAX_ZOOM = { rosette: 1e6, disk: 60 };
/** Enlarging takes hold of the rim within this distance of it (CSS pixels). */
const RIM_REACH = 60;
/** The drift moves the picture by this much of the centre's hyperbolic length each second. */
const DRIFT = 0.16;

/** A modular form over the disk, drawn per pixel. */
export class ModularRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      uDisk: { value: false },
      uCharacter: { value: false },
      uZeros: { value: false },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uDpr: { value: 1 },
      uPetals: { value: 6 },
      uReferencePx: { value: new Vector2() },
      uReference: { value: new Vector2(1, 0) },
      uHeight: { value: 1 },
      uRank: { value: 8 },
      uFactors: { value: 1 },
      uBase: { value: [new Vector2(), new Vector2()] },
      uMove: { value: [new Vector2(), new Vector2()] },
      uPole: { value: [new Vector2(), new Vector2()] },
      uState: { value: [0, 0] },
      uLevel: { value: [1, 1] },
      uTerms: { value: [0, 0] },
      uWeight: { value: [0, 0] },
      uPower: { value: [1, 1] },
      uPhase: { value: 0 },
      uOffset: { value: 0 },
      uMoves0: { value: null as DataTexture | null },
      uMoves1: { value: null as DataTexture | null },
      uSeries0: { value: null as DataTexture | null },
      uSeries1: { value: null as DataTexture | null },
    },
  });
  private readonly gestures: Gestures;
  private tables: ThetaTables | null = null;
  private picture: ModularPicture = { disk: false, petals: 6, character: false, zeros: false };
  private windows: Window[] = [];
  /** The disk's window without its modular transformations, as (α, β): for the pointer. */
  private travelled: [Complex, Complex] = [
    [1, 0],
    [0, 0],
  ];
  private zoom = 1;
  /** The point of the unit disk at the centre of the free area, and the turn of the rosette. */
  private at: Complex = [0, 0];
  private turned = 0;
  private drifting = false;
  private last = 0;

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: ModularHover | null) => void = () => {},
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => {},
      { adaptive: true },
    );
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to),
      rotate: (from, to) => {
        const { cx, cy } = this.frame();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.rotate(angle(to) - angle(from));
      },
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointermove', this.hover);
    this.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  show(tables: ThetaTables): void {
    this.tables = tables;
    const u = this.material.uniforms;
    u.uRank.value = tables.rank;
    u.uFactors.value = tables.factors.length;
    // The factors measure Im τ at scale · τ.
    u.uOffset.value = -tables.factors.reduce(
      (s, f) => s + (f.power * f.rank * Math.log(f.scale)) / 4,
      0,
    );
    [0, 1].forEach((i) => {
      const f = tables.factors[i] ?? tables.factors[0];
      u.uLevel.value[i] = f.level;
      u.uTerms.value[i] = f.terms;
      u.uWeight.value[i] = f.rank / 2;
      u.uPower.value[i] = f.power;
      for (const [name, texture] of [
        [`uMoves${i}`, movesTexture(f)],
        [`uSeries${i}`, seriesTexture(f)],
      ] as const) {
        u[name].value?.dispose();
        u[name].value = texture;
      }
    });
    // The view stays where it is: only the function changes.
    this.windows = tables.factors.map((f) => new Window(f));
    this.windows.forEach((w) => w.move(...this.travelled));
    this.stage.recalibrate();
  }

  setPicture(picture: ModularPicture): void {
    if (picture.disk !== this.picture.disk) {
      this.picture = picture;
      this.reset();
    }
    this.picture = picture;
    const u = this.material.uniforms;
    u.uDisk.value = picture.disk;
    u.uPetals.value = picture.petals;
    u.uCharacter.value = picture.character;
    u.uZeros.value = picture.zeros;
    this.unhover();
    this.stage.invalidate();
  }

  setDrift(on: boolean): void {
    this.drifting = on && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.last = 0;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.zoom = 1;
    this.at = [0, 0];
    this.turned = 0;
    this.travelled = [
      [1, 0],
      [0, 0],
    ];
    this.windows = this.tables?.factors.map((f) => new Window(f)) ?? [];
    this.gestures.stop();
    this.unhover();
    this.stage.invalidate();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('pointermove', this.hover);
    this.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.gestures.dispose();
    const u = this.material.uniforms;
    for (const name of ['uMoves0', 'uMoves1', 'uSeries0', 'uSeries1']) u[name].value?.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  /** Centre and radius of the unit disk on screen, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const scale = FIT * Math.min(free, height) * this.zoom;
    return { cx: free / 2 - this.at[0] * scale, cy: height / 2 + this.at[1] * scale, scale };
  }

  /** The point of the unit disk at a CSS pixel position. */
  private toDisk({ x, y }: Point): Complex {
    const { width, height, inset } = this.stage;
    const { scale } = this.frame();
    return [this.at[0] + (x - (width - inset) / 2) / scale, this.at[1] - (y - height / 2) / scale];
  }

  /** The disk moves by isometries; the rosette is a plane picture and is pushed about. */
  private drag(from: Point, to: Point): void {
    if (this.picture.disk)
      return this.compose(glide(inside(this.toDisk(to)), inside(this.toDisk(from))));
    const { scale } = this.frame();
    this.at = [this.at[0] - (to.x - from.x) / scale, this.at[1] + (to.y - from.y) / scale];
    const r = Math.hypot(...this.at);
    if (r > 1) this.at = [this.at[0] / r, this.at[1] / r];
  }

  private rotate(angle: number): void {
    const half: Complex = [Math.cos(angle / 2), -Math.sin(angle / 2)];
    if (this.picture.disk) return this.compose([half, [0, 0]]);
    this.turned += angle;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    this.at = [c * this.at[0] - s * this.at[1], s * this.at[0] + c * this.at[1]];
  }

  private compose([alpha, beta]: [Complex, Complex]): void {
    this.windows.forEach((w) => w.move(alpha, beta));
    const [a, b] = this.travelled;
    const next = glideProduct([a, b], [alpha, beta]);
    const n = Math.sqrt(Math.hypot(...next[0]) ** 2 - Math.hypot(...next[1]) ** 2);
    this.travelled = next.map(([x, y]) => [x / n, y / n]) as [Complex, Complex];
  }

  /**
   * Enlarge about the point under the cursor. The detail is on the rim, a line that a cursor
   * misses: near it, or outside, the nearest point of the rim is held instead.
   */
  private zoomAt(point: Point, factor: number): void {
    let held = this.toDisk(point);
    const r = Math.hypot(...held);
    const { scale } = this.frame();
    if (r > 1 || (1 - r) * scale < RIM_REACH) held = [held[0] / r, held[1] / r];
    const most = this.picture.disk ? MAX_ZOOM.disk : MAX_ZOOM.rosette;
    const zoom = Math.min(Math.max(this.zoom * factor, 0.4), most);
    const k = this.zoom / zoom;
    this.zoom = zoom;
    this.at = [held[0] + (this.at[0] - held[0]) * k, held[1] + (this.at[1] - held[1]) * k];
    // Back at the size of the window the disk returns to the middle.
    if (zoom <= 1) this.at = [this.at[0] * zoom ** 8, this.at[1] * zoom ** 8];
    this.stage.invalidate();
  }

  /** The point τ shown at a point of the unit disk, or null outside it. */
  private tauAt(z: Complex): Complex | null {
    const r = Math.hypot(...z);
    if (r >= 1) return null;
    if (!this.picture.disk) {
      const { petals } = this.picture;
      const angle = Math.atan2(z[1], z[0]) - this.turned;
      return [
        (petals * (angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI)))) / (2 * Math.PI),
        (-petals * Math.log(Math.max(r, 1e-12))) / (2 * Math.PI),
      ];
    }
    const [[p, q], [s, t]] = this.travelled;
    // w ↦ (αw + β)/(β̄w + ᾱ), then i(1 + w)/(1 − w).
    const top = [p * z[0] - q * z[1] + s, p * z[1] + q * z[0] + t];
    const low = [s * z[0] + t * z[1] + p, s * z[1] - t * z[0] - q];
    const [n, m] = [
      [low[0] + top[0], low[1] + top[1]],
      [low[0] - top[0], low[1] - top[1]],
    ];
    const size = m[0] ** 2 + m[1] ** 2;
    const re = (n[0] * m[0] + n[1] * m[1]) / size;
    const im = (n[1] * m[0] - n[0] * m[1]) / size;
    return [-im, re];
  }

  /** The approaches of the factors: from the centre of the disk, or a point of the rosette in view. */
  private approaches(): Approach[] {
    if (this.picture.disk) return this.windows.map((w) => w.approach);
    const { petals } = this.picture;
    const { height, width, inset } = this.stage;
    const { cx, cy, scale } = this.frame();
    // Not too near the centre, where τ is far up, nor nearer the rim than the view is wide.
    const view = Math.min(width - inset, height) / scale;
    const distance = Math.hypot(...this.at);
    const r = Math.max(Math.min(distance, 1 - Math.min(0.25, 0.3 * view)), 0.5);
    const direction = distance > 1e-9 ? Math.atan2(this.at[1], this.at[0]) : 0;
    const z: Complex = [r * Math.cos(direction), r * Math.sin(direction)];
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const tau = this.tauAt(z)!;
    u.uReference.value.set(...z);
    u.uReferencePx.value.set((cx + z[0] * scale) * dpr, (height - cy + z[1] * scale) * dpr);
    u.uHeight.value = tau[1];
    return this.tables!.factors.map((f) => approachFrom(f, [mod(tau[0], petals), tau[1]]));
  }

  private draw(): boolean {
    if (!this.tables) return false;
    const gliding = this.gestures.step();
    this.drift();
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    let phase = 0;
    this.approaches().forEach(({ base, move, pole, fold }, i) => {
      u.uBase.value[i].set(...base);
      u.uMove.value[i].set(...move);
      u.uPole.value[i].set(...pole);
      u.uState.value[i] = fold.state;
      const f = this.tables!.factors[i];
      phase += f.power * (fold.phase + (f.rank / 2) * fold.turn);
      // η has the weight ½ and its own multiplier; it goes down with the first factor.
      if (i === 0 && this.picture.character)
        phase -= this.tables!.rank * (fold.translations / 24 + fold.turn / 2);
    });
    u.uPhase.value = phase - Math.round(phase);
    this.stage.renderer.render(this.scene, this.camera);
    return gliding || this.drifting;
  }

  /** The disk drifts along horocycles about a cusp on its rim; the rosette turns. */
  private drift(): void {
    if (!this.drifting) return;
    const now = performance.now();
    const seconds = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
    this.last = now;
    const t = DRIFT * seconds;
    if (this.picture.disk)
      this.compose([
        [1, t / 2],
        [0, -t / 2],
      ]);
    else this.rotate(t);
  }

  private hover = (e: PointerEvent): void => {
    if (e.buttons || !this.tables) return this.unhover();
    const rect = this.stage.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const tau = this.tauAt(this.toDisk({ x, y }));
    this.onHover(tau && tau[1] > 1e-10 ? { tau, x, y, width: this.stage.width } : null);
  };

  private unhover = (): void => this.onHover(null);
}

const mod = (x: number, m: number) => x - m * Math.round(x / m);

const inside = ([x, y]: Complex): Complex => {
  const k = Math.min(1, 0.985 / Math.max(Math.hypot(x, y), 1e-9));
  return [k * x, k * y];
};

/** (α β; β̄ ᾱ)(γ δ; δ̄ γ̄), as its first row. */
function glideProduct([a, b]: [Complex, Complex], [c, d]: [Complex, Complex]): [Complex, Complex] {
  return [
    [
      a[0] * c[0] - a[1] * c[1] + b[0] * d[0] + b[1] * d[1],
      a[0] * c[1] + a[1] * c[0] + b[1] * d[0] - b[0] * d[1],
    ],
    [
      a[0] * d[0] - a[1] * d[1] + b[0] * c[0] + b[1] * c[1],
      a[0] * d[1] + a[1] * d[0] + b[1] * c[0] - b[0] * c[1],
    ],
  ];
}

function texture(data: Float32Array, width: number, height: number): DataTexture {
  const t = new DataTexture(data, width, height, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
}

/** Row s, column n: the next state and the phase gained. */
function movesTexture(f: ThetaFactor): DataTexture {
  const columns = f.level + 1;
  const data = new Float32Array(4 * f.states * columns);
  for (let i = 0; i < f.states * columns; i++) data.set(f.moves.subarray(2 * i, 2 * i + 2), 4 * i);
  return texture(data, columns, f.states);
}

/** Row s, column t: the coefficient and the exponent of a term. */
function seriesTexture(f: ThetaFactor): DataTexture {
  const data = new Float32Array(4 * f.states * f.terms);
  for (let i = 0; i < f.states * f.terms; i++) data.set(f.series.subarray(3 * i, 3 * i + 3), 4 * i);
  return texture(data, f.terms, f.states);
}
