import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DepthTexture,
  FloatType,
  HalfFloatType,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  OneFactor,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  ZeroFactor,
  type IUniform,
} from 'three';
import type { LatticePacking, OrbitPacking, Packing, Pearls } from '../../engine/api';
import { apply, identity, mul, type Mat, type Vec } from '../../math/forms';
import { DEPTH_RAMP, ORBIT_COLOURS } from '../../theme';
import { Gestures, type Point } from '../disk/gestures';
import { FrameClock } from '../clock';
import { Stage } from '../stage';
import { glassFragment } from '../pearls/nacre';
import {
  breathAt,
  cornerOf,
  FACING,
  meetLayer,
  PEARL_KINDS,
  PEARL_RAMP,
  pearlColour,
  placeOf,
  SETTINGS,
  sizeAt,
} from '../pearls/setting';
import { inverseTexture, latticeGeometry, orbitGeometry, squares } from './geometry';
import {
  determinantSign,
  ETA,
  inverseOf,
  partOf,
  rotationAbout,
  similarity,
  tidy,
  turning,
} from './moebius';
import { between, START } from './opening';
import {
  blurFragment,
  copyFragment,
  eyeVertex,
  lightFragment,
  lightVertex,
  marbleFragment,
  nearestFragment,
  occlusionFragment,
  screenVertex,
} from './shaders';

/** The camera stands here on the z axis and sees this half angle's slope of the picture. */
const EYE = 4.6;
const SLOPE = 0.262;
const [NEAR, FAR] = [0.4, 8.6];
/** Towards the light: up, to the left and from the front, whichever way the packing is turned. */
const LIGHT = [-0.45, 0.62, 0.64];
/** Half the width of what the light is followed through, and the side of its map in pixels. */
const SPAN = 1.32;
const SHADOW = 2048;
/** The same where drawing is by software, and the number of balls drawn there, the largest. */
const COARSE = 512;
const FEW = 5000;
/** Taking a marble for the outer shell lasts this long (ms). */
const TURN_MS = 3600;
/** Turns of the packing on its own (radians per second) and of the moving space (periods). */
const SPIN = 0.11;
const GLIDE = 0.035;
/** Magnification of a lattice at most; a fractal packing has no end. */
const LATTICE_ZOOM = 9;
/** The colour of the ball at the centre of a lattice. */
const CENTRAL = '#fff3cf';

export interface MarbleLook {
  /** How far the corner is cut open, 0 to 1. */
  cut: number;
  engraved: boolean;
  colour: 'size' | 'kind';
}

/** A ball under the pointer. */
export interface Pick {
  index: number;
  x: number;
  y: number;
  width: number;
}

/** The Pearls view draws the horoballs of an orbit in nacre, and in a ball of glass: see there. */
export type Setting = keyof typeof SETTINGS;

const ease = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

/**
 * A packing by balls, lit and shadowed, in passes: the depths seen from the light, the nearest
 * surface seen by the camera, the ambient occlusion it leaves, and the marbles themselves on a
 * multisampled target.
 *
 * For the packing of an orbit the picture is a Möbius map applied to a list of balls. The packing
 * is carried to itself by the group, so the map is kept in the fundamental chamber: the list, which
 * is complete about there down to small sizes, then serves at every magnification and wherever
 * one turns.
 *
 * The renderer also draws the Pearls view, whose balls are horoballs of the same groups.
 */
export class MarblesRenderer {
  private readonly stage: Stage;
  private readonly flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly shared: Record<string, IUniform> = {
    uCutAt: { value: new Vector4(0, 0, 0, 1) },
    uCut: { value: 1 },
    uEye: { value: new Vector3(0, 0, EYE) },
    uFocal: { value: new Vector2(1, 1) },
    uShift: { value: new Vector2() },
    uRange: { value: new Vector2(NEAR, FAR) },
    uPixel: { value: 0.001 },
    uLight: { value: lightFrame() },
    uSpan: { value: SPAN },
    uTexel: { value: (2 * SPAN) / SHADOW },
    uFull: { value: new Vector2(1, 1) },
    uDepth: { value: null },
    uNormal: { value: null },
    uOcclusion: { value: null },
    uShadow: { value: null },
    uPicture: { value: null },
    uEngrave: { value: 1 },
    // An orbit.
    uMapA: { value: new Matrix4() },
    uMapB: { value: new Vector4() },
    uMapC: { value: new Vector4() },
    uMapD: { value: 1 },
    uBackA: { value: new Matrix4() },
    uBackB: { value: new Vector4() },
    uBackC: { value: new Vector4() },
    uBackD: { value: 1 },
    uInverse: { value: null },
    uWall: { value: [0, 1, 2, 3, 4].map(() => new Vector4()) },
    uWallLast: { value: [0, 0, 0, 0, 0] },
    uWalls: { value: 0 },
    uByKind: { value: 0 },
    uKind: { value: [0, 1, 2, 3, 0].map((c) => paint(ORBIT_COLOURS[c])) },
    uRamp: { value: DEPTH_RAMP.map(paint) },
    uSwell: { value: 1 },
    uCorner: { value: [new Vector3(), new Vector3()] },
    uCuspNull: { value: Array.from({ length: 4 }, () => new Vector4()) },
    uCuspDual: { value: Array.from({ length: 8 }, () => new Vector4()) },
    uCuspStep: { value: Array.from({ length: 8 }, () => new Vector4()) },
    uInner: { value: pearlColour(PEARL_KINDS[0]) },
    uGlobe: { value: new Vector4(0, 0, 0, 1) },
    // A lattice.
    uPlace: { value: new Matrix4() },
    uSize: { value: 1 },
    uSlide: { value: 0 },
    uRadius: { value: 1 },
    uExtent: { value: 1 },
    uCentral: { value: paint(CENTRAL) },
    uMirror: { value: Array.from({ length: 9 }, () => new Vector3()) },
    uMirrors: { value: 0 },
  };
  private readonly shadowed = this.material(lightVertex, lightFragment);
  private readonly nearest = this.material(eyeVertex, nearestFragment);
  private readonly marbles = this.material(eyeVertex, marbleFragment);
  private readonly occlusion = this.material(screenVertex, occlusionFragment, false);
  private readonly blur = this.material(screenVertex, blurFragment, false);
  private readonly copy = this.material(screenVertex, copyFragment, false);
  private readonly glass = this.material(screenVertex, glassFragment, false);
  private readonly balls: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly screen: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly instances = new Scene();
  private readonly full = new Scene();
  private readonly targets = {
    shadow: depthTarget(SHADOW),
    nearest: depthTarget(1),
    occlusion: target(1, HalfFloatType, NearestFilter),
    blurred: target(1, HalfFloatType, NearestFilter),
    picture: new WebGLRenderTarget(1, 1, { samples: 4, minFilter: LinearFilter }),
  };
  private readonly gestures: Gestures;
  private orbit: OrbitPacking | null = null;
  private lattice: LatticePacking | null = null;
  /** For pearls, how they are set. */
  private setting: Setting | null = null;
  private cut = 0;
  /** For an orbit, the map from its coordinates to the picture. */
  private map: Mat = identity(5);
  private mirrors: Mat[] = [];
  /** The magnification and shift that zooming has made; for a lattice also its rotation. */
  private zoom = 1;
  private shift: Vec = [0, 0, 0];
  private rotation: Mat = identity(3);
  private shell = 0;
  private turnTo: {
    path: (s: number) => Mat;
    from: Mat;
    /** The ball outside at the start, and the one outside at the end. */
    outer: Vec;
    next: Vec;
    zoom: number;
    shift: Vec;
    started: number;
    shell: number;
  } | null = null;
  private spinning = false;
  private gliding = false;
  private breathing = false;
  private breath = 0;
  private slide = 0;
  private readonly clock = new FrameClock();
  private pressed: Point | null = null;

  constructor(
    host: HTMLElement,
    private readonly on: {
      /** A ball is under the pointer, or none. */
      hover(pick: Pick | null): void;
      /** Another kind of ball has become the outer shell: an index into OrbitPacking.shells. */
      shell(index: number): void;
      /** The moving space has glided on, to this share of its period. */
      slide(share: number): void;
      /** Pearls that breathe have this size, 1 when they touch. */
      size?(size: number): void;
    },
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.resize(),
      { adaptive: true },
    );
    this.balls = new Mesh<InstancedBufferGeometry, ShaderMaterial>(squares(0), this.nearest);
    this.balls.frustumCulled = false;
    this.instances.add(this.balls);
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.screen = new Mesh<BufferGeometry, ShaderMaterial>(quad, this.occlusion);
    this.screen.frustumCulled = false;
    this.full.add(this.screen);
    this.shared.uShadow.value = this.targets.shadow.depthTexture;
    this.shared.uDepth.value = this.targets.nearest.depthTexture;
    this.shared.uNormal.value = this.targets.nearest.texture;
    this.shared.uPicture.value = this.targets.picture.texture;
    // Colours arrive covered in part, and alpha counts how much of a pixel is left empty.
    Object.assign(this.marbles, {
      alphaToCoverage: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: ZeroFactor,
      blendDstAlpha: ZeroFactor,
    });
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to),
      rotate: (from, to) => {
        const { cx, cy } = this.frame();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.rotate(rotationAbout([0, 0, 1], angle(to) - angle(from)));
      },
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    const canvas = this.stage.canvas;
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.lift);
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.leave);
  }

  /**
   * Show a packing, from its start; `shell` is the kind of ball outside, for that of an orbit. With a
   * setting the balls of the orbit are pearls.
   */
  show(data: Packing, shell: number, setting: Setting | null = null): void {
    this.orbit = data.orbit;
    this.lattice = data.lattice;
    this.setting = setting;
    this.leave();
    this.balls.geometry.dispose();
    this.balls.geometry = data.orbit ? orbitGeometry(data.orbit) : latticeGeometry(data.lattice!);
    this.shared.uInverse.value?.dispose();
    this.shared.uInverse.value = data.orbit ? inverseTexture(data.orbit) : null;
    if (data.orbit) this.setOrbit(data.orbit);
    else this.setLattice(data.lattice!);
    for (const m of [this.shadowed, this.nearest, this.marbles]) {
      m.defines = data.lattice
        ? { LATTICE: 1 }
        : setting
          ? { PEARL: 1, ...(setting === 'single' ? { LAYERED: 1 } : {}) }
          : data.orbit!.rank === 4
            ? { HOLLOW: 1 }
            : {};
      m.needsUpdate = true;
    }
    this.shell = Math.min(shell, (data.orbit?.shells.length ?? 1) - 1);
    this.resize();
    this.reset();
    this.stage.recalibrate();
  }

  /** Show pearls, seen from a kind of cusp. */
  showPearls(data: Pearls, cusp: number): void {
    const { uCuspNull, uCuspDual, uCuspStep } = this.shared;
    const vector = ([a, b, c, d]: Vec) => new Vector4(a, b, c, d);
    const covector = ([a, b, c, d]: Vec) => new Vector4(-a, b, c, d);
    const nowhere = { a: [0, 0, 0, 0], b: [0, 0, 0, 0] };
    data.cusps.forEach(({ translations }, k) => {
      uCuspNull.value[k] = covector(data.orbit.shells[k].ball);
      for (const i of [0, 1]) {
        const { a, b } = translations[i] ?? nowhere;
        uCuspDual.value[2 * k + i] = covector(b);
        uCuspStep.value[2 * k + i] = vector(a);
      }
    });
    this.shared.uRamp.value = PEARL_RAMP.map(pearlColour);
    this.shared.uKind.value = [0, 1, 2, 3, 0].map((c) => pearlColour(PEARL_KINDS[c]));
    this.show({ orbit: data.orbit, lattice: null }, cusp, data.kind);
  }

  /** The kind of ball outside, when chosen otherwise than by a click. */
  setShell(shell: number): void {
    const index = Math.min(shell, (this.orbit?.shells.length ?? 1) - 1);
    if (!this.orbit || index === (this.turnTo?.shell ?? this.shell)) return;
    this.shell = index;
    this.reset();
  }

  setLook({ cut, engraved, colour }: MarbleLook): void {
    this.cut = cut;
    this.shared.uEngrave.value = engraved ? 1 : 0;
    this.shared.uByKind.value = colour === 'kind' ? 1 : 0;
    this.stage.invalidate();
  }

  /** The size of pearls, 1 when they touch: the horoball of n swells as n is divided by it. */
  setSize(size: number): void {
    this.shared.uSwell.value = 1 / size;
    this.stage.invalidate();
  }

  /** Let pearls swell from beads until they touch, and shrink again. */
  setBreath(on: boolean): void {
    if (on && !this.breathing) this.breath = breathAt(1 / (this.shared.uSwell.value as number));
    this.breathing = on;
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.spinning = on;
    this.stage.invalidate();
  }

  /** Move the space that cuts the lattice, to this share of its period. */
  setSlide(share: number): void {
    this.slide = share;
    this.stage.invalidate();
  }

  setGlide(on: boolean): void {
    this.gliding = on;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.turnTo = null;
    this.zoom = 1;
    this.shift = [0, 0, 0];
    this.rotation = this.setting
      ? SETTINGS[this.setting]
      : this.orbit?.rank === 4
        ? between(this.orbit, this.frameOf(this.orbit))
        : START;
    if (this.orbit)
      this.map = mul(similarity(this.rotation, 1, [0, 0, 0]), this.frameOf(this.orbit));
    this.gestures?.stop();
    this.stage.invalidate();
  };

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.lift);
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.shared.uInverse.value?.dispose();
    this.balls.geometry.dispose();
    this.screen.geometry.dispose();
    for (const m of [
      this.shadowed,
      this.nearest,
      this.marbles,
      this.occlusion,
      this.blur,
      this.copy,
      this.glass,
    ])
      m.dispose();
    for (const t of Object.values(this.targets)) {
      t.depthTexture?.dispose();
      t.dispose();
    }
    this.stage.dispose();
  }

  private material(vertexShader: string, fragmentShader: string, depth = true): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.shared,
      depthTest: depth,
      depthWrite: depth,
    });
  }

  private setOrbit(data: OrbitPacking): void {
    const u = this.shared;
    const rows = Array.from({ length: data.rank }, (_, i) =>
      Array.from(data.mirrors.subarray(5 * i, 5 * i + 5)),
    );
    this.mirrors = rows.map((n) =>
      n.map((x, i) => n.map((y, j) => (i === j ? 1 : 0) - 2 * x * ETA[j] * y)),
    );
    u.uWalls.value = data.rank;
    rows.forEach((n, i) => {
      u.uWall.value[i].set(-n[0], n[1], n[2], n[3]);
      u.uWallLast.value[i] = n[4];
    });
  }

  private setLattice(data: LatticePacking): void {
    const u = this.shared;
    u.uRadius.value = data.radius;
    u.uExtent.value = data.extent;
    u.uMirrors.value = Math.min(data.mirrors.length, 9);
    data.mirrors.slice(0, 9).forEach((m, i) => u.uMirror.value[i].fromArray(m));
  }

  /** Disks on a sphere, drawn as hollows. */
  private get hollow(): boolean {
    return this.orbit?.rank === 4 && !this.setting;
  }

  /** The picture from a shell, before it is turned. */
  private frameOf(data: OrbitPacking, shell = this.shell): Mat {
    const { frame } = data.shells[shell];
    return [0, 1, 2, 3, 4].map((i) => frame.slice(5 * i, 5 * i + 5));
  }

  /** Centre of the free area and pixels per unit of slope, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return { cx: free / 2, cy: height / 2, scale: Math.min(free, height) / 2 / SLOPE };
  }

  private rotate(R: Mat): void {
    this.rotation = mul(R, this.rotation);
    this.shift = apply(R, this.shift);
    this.map = mul(similarity(R, 1, [0, 0, 0]), this.map);
    if (this.turnTo) {
      const { path } = this.turnTo;
      const by = similarity(R, 1, [0, 0, 0]);
      const back = inverseOf(by);
      this.turnTo.path = (s) => mul(mul(by, path(s)), back);
      this.turnTo.from = mul(by, this.turnTo.from);
    }
  }

  private drag(from: Point, to: Point): void {
    const { scale } = this.frame();
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const size = Math.hypot(dx, dy);
    if (!size) return;
    // A point on the near side of the unit ball follows the pointer.
    this.rotate(rotationAbout([dy / size, dx / size, 0], (size / scale) * (EYE - 1)));
  }

  /** Magnify about the point of the picture under the pointer. */
  private zoomAt(at: Point, factor: number): void {
    if (this.turnTo) return;
    const least = 0.55;
    const z = Math.max(
      least / this.zoom,
      this.lattice ? Math.min(factor, LATTICE_ZOOM / this.zoom) : factor,
    );
    const { x: focus } = this.trace(at) ?? { x: this.onPlane(at) };
    // Within a hollow there is nothing smaller to see: the detail is at its rim.
    const below = this.zoom - Math.hypot(...focus.map((f, i) => f - this.shift[i]));
    if (this.hollow && z > 1 && below > 1.4) return;
    const move = focus.map((f) => f * (1 - z));
    this.zoom *= z;
    this.shift = this.shift.map((s, i) => z * s + move[i]);
    this.map = mul(similarity(identity(3), z, move), this.map);
    // On the way out the picture comes back to its middle.
    if (z < 1) {
      const back = this.shift.map(
        (s) => -s * Math.min(1, (1 - z) * 2.5) * Math.min(1, 1 / this.zoom),
      );
      this.shift = this.shift.map((s, i) => s + back[i]);
      this.map = mul(similarity(identity(3), 1, back), this.map);
    }
    this.stage.invalidate();
  }

  private ray({ x, y }: Point): Vec {
    const { cx, cy, scale } = this.frame();
    const d = [(x - cx) / scale, (cy - y) / scale, -1];
    return d.map((c) => c / Math.hypot(...d));
  }

  private onPlane(at: Point): Vec {
    const d = this.ray(at);
    return [0, 1, 2].map((i) => (i === 2 ? EYE : 0) - (EYE / d[2]) * d[i]);
  }

  /** The ball seen at a point of the screen, and where. */
  private trace(at: Point): { index: number; x: Vec } | null {
    const d = this.ray(at);
    const o = [0, 0, EYE];
    const { hollow, orbit } = this;
    if (this.setting === 'single' && orbit) return this.traceLayers(orbit, o, d);
    const swell = this.setting ? (this.shared.uSwell.value as number) : 1;
    let [best, index] = [Infinity, -1];
    const { uCut, uCutAt } = this.shared;
    const corner = uCutAt.value as Vector4;
    const kept = (cx: number, cy: number, cz: number, r: number, always: boolean) => {
      const inside =
        Math.min(cx - corner.x, cy - corner.y, cz - corner.z) / corner.w - (uCut.value as number);
      return inside < -0.004 || always || r / corner.w > 0.165;
    };
    const test = (k: number, nx: number, ny: number, nz: number, l: number, i: number) => {
      const h = k * o[2] * d[2] - (nx * d[0] + ny * d[1] + nz * d[2]);
      const power = k * o[2] * o[2] - 2 * nz * o[2] + l;
      const disc = h * h - k * power;
      if (disc < 0 || (power <= 0 && !hollow)) return;
      const t = hollow ? (Math.sqrt(disc) - h) / k : power / (Math.sqrt(disc) - h);
      if (t <= NEAR || t >= best) return;
      const out = o.map((c, a) => c + t * d[a] - this.shift[a]);
      if (!hollow || Math.hypot(...out) < this.zoom) [best, index] = [t, i];
    };
    if (this.orbit) {
      const { balls, count } = this.orbit;
      const m = this.map.flat();
      const at = (row: number, i: number) =>
        (m[row] * balls[i] +
          m[row + 1] * balls[i + 1] +
          m[row + 2] * balls[i + 2] +
          m[row + 3] * balls[i + 3]) *
          swell +
        m[row + 4] * balls[i + 4];
      for (let i = 0; i < count; i++) {
        const [v0, v4] = [at(0, 5 * i), at(20, 5 * i)];
        const k = v0 - v4;
        if (k < 1e-4) continue;
        const [v1, v2, v3] = [at(5, 5 * i), at(10, 5 * i), at(15, 5 * i)];
        const r = 1 / k;
        if (!hollow && (r / corner.w > 2.1 || !kept(v1 * r, v2 * r, v3 * r, r, false))) continue;
        test(k, v1, v2, v3, v0 + v4, i);
      }
    } else if (this.lattice) {
      const { centres, offsets, shell, count, radius, period } = this.lattice;
      const s = this.slide * period;
      const size = this.unit * this.zoom;
      const R = this.rotation;
      for (let i = 0; i < count; i++) {
        const square = radius ** 2 - offsets[2 * i] + (2 * offsets[2 * i + 1] - s) * s;
        if (square <= 1e-6) continue;
        const c = R.map(
          (row, a) =>
            size *
              (row[0] * centres[3 * i] +
                row[1] * centres[3 * i + 1] +
                row[2] * centres[3 * i + 2]) +
            this.shift[a],
        );
        if (!kept(c[0], c[1], c[2], 0, shell[i] < 2)) continue;
        const r = Math.sqrt(square) * size;
        const cc = c[0] ** 2 + c[1] ** 2 + c[2] ** 2;
        test(1 / r, c[0] / r, c[1] / r, c[2] / r, (cc - r * r) / r, i);
      }
    }
    return index < 0 ? null : { index, x: o.map((c, i) => c + best * d[i]) };
  }

  /** The layer of a single pearl that a ray meets first. */
  private traceLayers(orbit: OrbitPacking, o: Vec, d: Vec): { index: number; x: Vec } | null {
    let [best, index] = [Infinity, -1];
    for (let k = 0; k < orbit.count; k++) {
      const corner = (this.shared.uCorner.value[k] as Vector3).toArray();
      const t = meetLayer(apply(this.map, this.swollen(orbit, k)), corner, o, d);
      if (t !== null && t > NEAR && t < best) [best, index] = [t, k];
    }
    return index < 0 ? null : { index, x: o.map((c, i) => c + best * d[i]) };
  }

  /** The vector of a pearl at its present size. */
  private swollen(orbit: OrbitPacking, index: number): Vec {
    const swell = this.shared.uSwell.value as number;
    return Array.from(orbit.balls.subarray(5 * index, 5 * index + 5), (x, i) =>
      i < 4 ? x * swell : x,
    );
  }

  /** Units of the lattice to those of the picture, in which the cluster fills the unit ball. */
  private get unit(): number {
    return this.lattice ? 1 / (this.lattice.extent + this.lattice.radius) : 1;
  }

  /**
   * Make a ball the outer shell. If it is wω, the map that ends the turn is the view from the
   * shell ω after w⁻¹, and since w⁻¹ is a symmetry the picture ends as the view from ω. It is
   * reached along a geodesic, turning evenly, by the least turn that the symmetries of that view allow.
   */
  private turnInsideOut(ball: number): void {
    const data = this.orbit!;
    const shell = data.shells.findIndex((s) => s.node === data.node[ball]);
    const back = [0, 1, 2, 3, 4].map((i) =>
      Array.from(data.inverse.subarray(25 * ball + 5 * i, 25 * ball + 5 * i + 5)),
    );
    const from = tidy(this.map);
    const start = inverseOf(from);
    const target = this.setting
      ? mul(similarity(FACING, 1, [0, 0, 0]), this.frameOf(data, shell))
      : this.frameOf(data, shell);
    const ways = this.fixing(data.shells[shell].fixing).map((g) =>
      tidy(mul(mul(target, mul(g, back)), start)),
    );
    // A turn cannot make a mirror image; where the view has no mirrors, its own image will do.
    const image = identity(5).map((r, i) => (i === 1 ? r.map((x) => -x) : r));
    const proper = ways.filter((m) => determinantSign(m) > 0);
    const turns = proper.length ? proper : ways.map((m) => mul(image, m));
    const m = turns.reduce((a, b) => (turning(b) < turning(a) ? b : a));
    this.leave();
    this.turnTo = {
      path: partOf(m),
      from,
      // Both in the coordinates of the start, which the map may leave behind as it is folded.
      outer: this.outside(from),
      next: Array.from(data.balls.subarray(5 * ball, 5 * ball + 5)),
      zoom: this.zoom,
      shift: this.shift,
      started: performance.now(),
      shell,
    };
    this.stage.invalidate();
  }

  /** The ball that holds the point at infinity of the picture. */
  private outside(map: Mat): Vec {
    // Its pairing with that null vector, (1, 0, 0, 0, 1) before the map, is positive.
    const { balls, count } = this.orbit!;
    const far = [0, 1, 2, 3, 4].map((j) => map[4][j] - map[0][j]);
    for (let i = 0; i < count; i++) {
      const v = balls.subarray(5 * i, 5 * i + 5);
      if (far.reduce((s, x, j) => s + x * v[j], 0) > 1e-6) return Array.from(v);
    }
    return [0, 0, 0, 0, 1];
  }

  /** The finite group that the given mirrors generate. */
  private fixing(nodes: number[]): Mat[] {
    const key = (m: Mat) => m.map((r) => r.map((x) => Math.round(1e4 * x) + 0).join()).join();
    const group = [identity(5)];
    const seen = new Set([key(group[0])]);
    for (const g of group) {
      for (const i of nodes) {
        const h = mul(this.mirrors[i], g);
        if (seen.has(key(h)) || group.length >= 200) continue;
        seen.add(key(h));
        group.push(h);
      }
    }
    return group;
  }

  /** The map carried by the group to the fundamental chamber, where the list of balls is complete. */
  private fold(): void {
    let at = inverseOf(this.map).map((r) => r[0]);
    const data = this.orbit!;
    for (let n = 0; n < 400; n++) {
      let [least, wall] = [-1e-9, -1];
      for (let i = 0; i < data.rank; i++) {
        const s = ETA.reduce((t, e, k) => t + e * data.mirrors[5 * i + k] * at[k], 0);
        if (s < least) [least, wall] = [s, i];
      }
      if (wall < 0) break;
      at = apply(this.mirrors[wall], at);
      this.map = mul(this.map, this.mirrors[wall]);
    }
    this.map = tidy(this.map);
  }

  private resize(): void {
    const { width, height, inset } = this.stage;
    const dpr = this.stage.pixelRatio;
    const [w, h] = [Math.max(1, Math.floor(width * dpr)), Math.max(1, Math.floor(height * dpr))];
    const { scale } = this.frame();
    const u = this.shared;
    u.uFocal.value.set((2 * scale) / width, (2 * scale) / height);
    u.uShift.value.set(-inset / width, 0);
    u.uPixel.value = 1 / (scale * dpr);
    u.uFull.value.set(w, h);
    const slow = dpr < 0.45 * Math.min(window.devicePixelRatio, 2);
    const side = slow ? COARSE : SHADOW;
    this.balls.geometry.instanceCount = Math.min(
      this.orbit?.count ?? this.lattice?.count ?? 0,
      slow && this.orbit ? FEW : Infinity,
    );
    this.targets.shadow.setSize(side, side);
    u.uTexel.value = (2 * SPAN) / side;
    this.targets.nearest.setSize(w, h);
    this.targets.picture.setSize(w, h);
    this.targets.occlusion.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.targets.blurred.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
  }

  private draw(): boolean {
    if (!this.orbit && !this.lattice) return false;
    const now = performance.now();
    const ms = this.clock.tick(now);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let moving = this.gestures.step();
    if (this.turnTo) {
      moving = true;
      this.advanceTurn(now, still);
    }
    if (this.spinning && !still && !this.pressed && this.zoom < 1.6) {
      moving = true;
      this.rotate(rotationAbout([0, 1, 0], (SPIN * ms) / 1000));
    }
    if (this.gliding && !still && this.lattice?.period) {
      moving = true;
      this.slide = (this.slide + (GLIDE * ms) / 1000 / this.lattice.period) % 1;
      this.on.slide(this.slide);
    }
    if (this.breathing && !still) {
      moving = true;
      this.breath += ms;
      const size = sizeAt(this.breath);
      this.shared.uSwell.value = 1 / size;
      this.on.size?.(size);
    }
    this.place();
    this.render();
    return this.clock.goesOn(moving);
  }

  private advanceTurn(now: number, still: boolean): void {
    const t = this.turnTo!;
    const s = still ? 1 : Math.min(1, (now - t.started) / TURN_MS);
    const e = ease(s);
    this.map = this.steadied(mul(t.path(e), t.from), t.outer, t.next);
    this.zoom = t.zoom ** (1 - e);
    this.shift = t.shift.map((x) => x * (1 - e));
    if (s < 1) return;
    this.turnTo = null;
    this.shell = t.shell;
    this.on.shell(t.shell);
  }

  /**
   * On the way the packing would shrink from sight and wander. While it is all inside a ball, the
   * old shell at first and the new one at last, that ball is kept in the middle and not smaller
   * than the unit ball; in between it opens out on all sides.
   */
  private steadied(map: Mat, outer: Vec, next: Vec): Mat {
    if (this.hollow || this.setting) return map;
    for (const ball of [outer, next]) {
      const v = apply(map, ball);
      const k = v[0] - v[4];
      if (k >= -1e-6) continue;
      const radius = -1 / k;
      const z = 1 / Math.min(1, radius);
      const pull = Math.min(1, 1 / (radius * radius));
      const shift = [1, 2, 3].map((i) => (-z * pull * v[i]) / k);
      return mul(similarity(identity(3), z, shift), map);
    }
    return map;
  }

  /** The uniforms of the present map. */
  private place(): void {
    const u = this.shared;
    // At 0 the corner lies beyond the unit ball, at 1/2 at its centre. A string of pearls stays whole.
    u.uCut.value = this.setting === 'necklace' ? 1 : 0.62 - 1.28 * this.cut;
    u.uCutAt.value.set(...(this.shift as [number, number, number]), this.zoom);
    if (this.orbit) {
      this.fold();
      setMap(u, 'uMap', this.map);
      setMap(u, 'uBack', inverseOf(this.map));
      u.uGlobe.value.set(...(this.shift as [number, number, number]), this.zoom);
      if (this.setting === 'single') {
        // The pearl within stays whole.
        const place = placeOf(this.map, this.swollen(this.orbit, 0));
        u.uCorner.value[0].set(...(cornerOf(place, this.cut) as [number, number, number]));
        u.uCorner.value[1].setScalar(1e3);
      }
    } else {
      const R = this.rotation;
      const t = this.shift;
      u.uPlace.value.set(...([0, 1, 2].flatMap((i) => [...R[i], t[i]]) as Row12), 0, 0, 0, 1);
      u.uSize.value = this.unit * this.zoom;
      u.uSlide.value = this.slide * this.lattice!.period;
    }
  }

  private render(): void {
    const { renderer } = this.stage;
    const pass = (
      scene: Scene,
      mesh: Mesh,
      material: ShaderMaterial,
      to: WebGLRenderTarget | null,
    ) => {
      mesh.material = material;
      renderer.setRenderTarget(to);
      renderer.render(scene, this.flat);
    };
    const { shadow, nearest, occlusion, blurred, picture } = this.targets;
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = true;
    pass(this.instances, this.balls, this.shadowed, shadow);
    pass(this.instances, this.balls, this.nearest, nearest);
    pass(this.full, this.screen, this.occlusion, occlusion);
    this.shared.uOcclusion.value = occlusion.texture;
    pass(this.full, this.screen, this.blur, blurred);
    this.shared.uOcclusion.value = blurred.texture;
    renderer.setClearColor(0x000000, 1);
    pass(this.instances, this.balls, this.marbles, picture);
    renderer.setClearColor(0x000000, 0);
    pass(this.full, this.screen, this.setting ? this.glass : this.copy, null);
  }

  private local(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private press = (e: PointerEvent): void => {
    this.pressed = this.local(e);
    this.on.hover(null);
  };

  /** A click, not a drag: turn the packing inside out about the ball. */
  private lift = (e: PointerEvent): void => {
    const [from, to] = [this.pressed, this.local(e)];
    this.pressed = null;
    this.stage.invalidate();
    if (!from || e.button !== 0 || !this.orbit || this.turnTo || this.setting === 'single') return;
    if (Math.hypot(to.x - from.x, to.y - from.y) > 4) return;
    const hit = this.trace(to);
    if (hit) this.turnInsideOut(hit.index);
  };

  private hover = (e: PointerEvent): void => {
    if (e.buttons || this.turnTo || e.pointerType === 'touch') return this.leave();
    const at = this.local(e);
    const hit = this.trace(at);
    const turns = this.orbit && this.setting !== 'single';
    this.stage.canvas.style.cursor = hit && turns ? 'pointer' : 'grab';
    this.on.hover(hit && { index: hit.index, ...at, width: this.stage.width });
  };

  private leave = (): void => this.on.hover(null);
}

type Row12 = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

/** A colour of the theme as the shaders mix it: by its display values. */
function paint(colour: string): Color {
  return new Color(colour).convertLinearToSRGB();
}

/** Rows: two directions across the light, and the one towards it. */
function lightFrame(): Matrix3 {
  const l = new Vector3(...LIGHT).normalize();
  const x = new Vector3(0, 1, 0).cross(l).normalize();
  const y = l.clone().cross(x);
  return new Matrix3().set(x.x, x.y, x.z, y.x, y.y, y.z, l.x, l.y, l.z);
}

function target(size: number, type: typeof HalfFloatType, filter: typeof NearestFilter) {
  return new WebGLRenderTarget(size, size, {
    type,
    minFilter: filter,
    magFilter: filter,
    depthBuffer: false,
  });
}

function depthTarget(size: number): WebGLRenderTarget {
  const depthTexture = new DepthTexture(size, size, FloatType);
  return new WebGLRenderTarget(size, size, {
    depthTexture,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
}

function setMap(u: Record<string, IUniform>, name: string, m: Mat): void {
  u[`${name}A`].value.set(
    ...(m.slice(0, 4).flatMap((r) => r.slice(0, 4)) as Parameters<Matrix4['set']>),
  );
  u[`${name}B`].value.set(m[0][4], m[1][4], m[2][4], m[3][4]);
  u[`${name}C`].value.set(m[4][0], m[4][1], m[4][2], m[4][3]);
  u[`${name}D`].value = m[4][4];
}
