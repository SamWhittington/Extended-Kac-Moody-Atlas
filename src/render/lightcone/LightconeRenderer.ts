import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix3,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { Geometry, RootCone } from '../../engine/api';
import { apply, identity, inverse3, type Mat, type Vec } from '../../math/forms';
import { orbitColour } from '../../theme';
import { Gestures, type Point } from '../disk/gestures';
import { FrameClock } from '../clock';
import { Stage } from '../stage';
import { boost, clampBoost, dragDisk, rapidity, relax } from './motion';
import { IMAGINARY_RAMP, NULL_COLOUR, rgb } from './palette';
import {
  beadFragment,
  beadVertex,
  mirrorFragment,
  mirrorVertex,
  shellFragment,
  shellVertex,
} from './shaders';

export interface ConeHover {
  /** Index of the root; negative roots are named by the positive one and `negative`. */
  index: number;
  negative: boolean;
  x: number;
  y: number;
  width: number;
}

const GEOMETRY: Record<Geometry, number> = { spherical: 0, euclidean: 1, hyperbolic: 2 };
const FOV = 30;
const HALF = Math.tan((FOV * Math.PI) / 360);
/** Half the height of the free area, in half heights of the cone, and in radii of the disk. */
const [FRAME_CONE, FRAME_DISK] = [1.5, 1 / 0.92];
/** The picture sits this much above the middle, clear of the status (CSS pixels). */
const LIFT = 14;
/** Where the camera starts: the angle from the vertical, in radians, and round the axis. */
const [POLAR, AZIMUTH] = [1.13, 0.5];
/** Radius of a real root in the units of the root space, and what it is at most of the cone. */
const [BEAD, BEAD_MAX] = [0.115, 0.034];
const SPIN = 0.11;
/** Rapidity per pixel dragged. */
const BOOST_PER_PX = 1 / 260;
/** Time constant of the easing towards what the controls ask for (ms). */
const EASE_MS = 130;
const MAX_MIRRORS = 1600;
const SEGMENTS = 56;

/**
 * The roots of a rank-3 slice in the space they span: Minkowski space with its light cone, a
 * cylinder round the null line, or a sphere. The view is an isometry of the form and a camera.
 */
export class LightconeRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.05, 60);
  private readonly shared = {
    uMove: { value: new Matrix3() },
    uBack: { value: new Matrix3() },
    uTop: { value: 1 },
    uUnit: { value: 1 },
    uFlat: { value: 0 },
    uGeometry: { value: 2 },
    uDpr: { value: 1 },
    uViewport: { value: new Vector2(1, 1) },
    uPixels: { value: 1 },
    uDepth: { value: new Vector2(3, 7) },
    uFade: { value: 1 },
    uLogMax: { value: 1 },
    uBead: { value: 0.02 },
    uRing: { value: 1 },
    uMirrors: { value: 0 },
    uRim: { value: 0 },
    uPicked: { value: new Vector2(-1, 1) },
    uLine: { value: -1 },
    uRamp: { value: IMAGINARY_RAMP.map((c) => new Vector3(...rgb(c))) },
  };
  private readonly beads = [1, -1].map((sign) => new Points(new BufferGeometry(), this.bead(sign)));
  private readonly mirrors: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly sheet = new PlaneGeometry(1, 1, 144, 72).translate(0.5, 0.5, 0);
  private shells: Mesh<PlaneGeometry, ShaderMaterial>[] = [];
  private readonly gestures: Gestures;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private cone: RootCone | null = null;
  private move: Mat = identity(3);
  private azimuth = AZIMUTH;
  private turn = 0;
  private polar = POLAR;
  private zoom = 1;
  /** What the controls ask for; the picture follows. */
  private wanted = { top: 1, flat: 0 };
  private flat = 0;
  private top = 1;
  /** Coming back to rest after a double click. */
  private returning = false;
  private boosting = false;
  private spinning = false;
  private pointed = false;
  /** The mirror drawn for each real root: its place among the lines, after the rim. */
  private lineOf = new Map<number, number>();
  private readonly clock = new FrameClock();

  constructor(
    host: HTMLElement,
    private readonly onHover: (hover: ConeHover | null) => void = () => {},
    private readonly onMove: (rapidity: number) => void = () => {},
  ) {
    this.stage = new Stage(host, () => this.draw());
    this.mirrors = new Mesh(
      new InstancedBufferGeometry(),
      this.material(mirrorVertex, mirrorFragment),
    );
    for (const object of [...this.beads, this.mirrors]) {
      object.frustumCulled = false;
      this.scene.add(object);
    }
    this.mirrors.renderOrder = 2;
    this.beads.forEach((b) => (b.renderOrder = 3));
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to, this.boosting),
      rotate: (from, to) => this.drag(from, to, !this.boosting),
      zoom: (_, factor) => {
        this.zoom = Math.min(Math.max(this.zoom * factor, 0.5), 12);
        this.stage.invalidate();
      },
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointermove', this.hover);
    this.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  /** Show the roots of a slice, from the direction of its chamber. */
  show(cone: RootCone): void {
    const first = this.cone === null;
    this.cone = cone;
    this.move = identity(3);
    this.returning = false;
    this.shared.uGeometry.value = GEOMETRY[cone.geometry];
    this.setBeads(cone);
    this.setMirrors(cone);
    this.setShells(cone);
    if (first) this.flat = this.wanted.flat;
    this.onMove(0);
    this.unhover();
    this.stage.invalidate();
  }

  /** Cut the cone at height `height`, in the units of RootCone.step; the largest multiplicity there. */
  setHeight(height: number, largest: number): void {
    const c = this.cone;
    if (!c) return;
    const jump = this.wanted.top === 1;
    this.wanted.top =
      c.geometry === 'spherical' ? Math.sqrt(c.shells[0].norm) : c.step * (height + 0.02);
    if (jump || this.still) this.top = this.wanted.top;
    this.shared.uFade.value = 0.6 * c.step;
    this.shared.uLogMax.value = Math.max(Math.log(largest), 0.7);
    this.stage.invalidate();
  }

  /** 0: the space; 1: the disk. */
  setFlat(flat: number): void {
    this.wanted.flat = flat;
    if (this.still || !this.cone) this.flat = flat;
    this.stage.invalidate();
  }

  setBoosting(on: boolean): void {
    this.boosting = on;
  }

  setSpin(on: boolean): void {
    this.spinning = on;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.gestures.stop();
    this.zoom = 1;
    this.polar = POLAR;
    this.azimuth = AZIMUTH;
    this.turn = 0;
    if (this.still) this.move = identity(3);
    else this.returning = true;
    this.unhover();
    this.stage.invalidate();
  };

  dispose(): void {
    this.stage.canvas.removeEventListener('pointermove', this.hover);
    this.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.gestures.dispose();
    this.clearShells();
    this.sheet.dispose();
    for (const o of [...this.beads, this.mirrors]) {
      o.geometry.dispose();
      o.material.dispose();
    }
    this.stage.dispose();
  }

  private material(vertexShader: string, fragmentShader: string, own = {}): ShaderMaterial {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { ...this.shared, ...own },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      // Premultiplied: opaque where alpha is 1, pure light where it is 0.
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
    });
  }

  private bead(sign: number): ShaderMaterial {
    return this.material(beadVertex, beadFragment, { uSign: { value: sign } });
  }

  private setBeads(cone: RootCone): void {
    const n = cone.count;
    const level = new Float32Array(n);
    const kind = new Float32Array(n);
    const colour = new Float32Array(3 * n);
    const gold = rgb(NULL_COLOUR);
    const real = new Map(cone.shells.flatMap((s) => s.orbits).map((o) => [o, rgb(orbitColour(o))]));
    for (let r = 0; r < n; r++) {
      level[r] = Math.log(cone.mult[r]);
      kind[r] = cone.norms[r] > 0 ? 0 : cone.norms[r] === 0 ? 1 : 2;
      colour.set(kind[r] === 0 ? real.get(cone.orbit[r])! : gold, 3 * r);
    }
    // Imaginary roots first: the beads of the real roots lie over their light.
    const order = Array.from({ length: n }, (_, r) => r).sort((a, b) => kind[b] - kind[a]);
    for (const b of this.beads) {
      b.geometry.dispose();
      b.geometry = new BufferGeometry();
      b.geometry.setAttribute('position', new BufferAttribute(cone.points, 3));
      b.geometry.setAttribute('aLevel', new BufferAttribute(level, 1));
      b.geometry.setAttribute('aKind', new BufferAttribute(kind, 1));
      b.geometry.setAttribute('aColour', new BufferAttribute(colour, 3));
      b.geometry.setIndex(new BufferAttribute(Uint32Array.from(order), 1));
    }
  }

  private setMirrors(cone: RootCone): void {
    const roots: number[] = [0, 0, 0];
    const colours: number[] = [0.45, 0.56, 0.78];
    this.lineOf = new Map();
    for (let r = 0; r < cone.count && this.lineOf.size < MAX_MIRRORS; r++) {
      if (cone.norms[r] <= 0) continue;
      roots.push(...cone.points.subarray(3 * r, 3 * r + 3));
      colours.push(...rgb(orbitColour(cone.orbit[r])));
      this.lineOf.set(r, this.lineOf.size + 1);
    }
    const g = new InstancedBufferGeometry();
    const strip: number[] = [];
    const index: number[] = [];
    for (let s = 0; s <= SEGMENTS; s++) {
      strip.push(s / SEGMENTS, -1, 0, s / SEGMENTS, 1, 0);
      if (s < SEGMENTS) index.push(2 * s, 2 * s + 1, 2 * s + 2, 2 * s + 1, 2 * s + 3, 2 * s + 2);
    }
    g.setAttribute('position', new BufferAttribute(Float32Array.from(strip), 3));
    g.setIndex(index);
    g.setAttribute('aRoot', new InstancedBufferAttribute(Float32Array.from(roots), 3));
    g.setAttribute('aColour', new InstancedBufferAttribute(Float32Array.from(colours), 3));
    g.instanceCount = this.lineOf.size + 1;
    this.mirrors.geometry.dispose();
    this.mirrors.geometry = g;
  }

  /** One surface per length of real roots, and the light cone or the null line. */
  private setShells(cone: RootCone): void {
    this.clearShells();
    const surfaces = cone.shells.map(({ norm, orbits }) => ({
      norm,
      colour: orbitColour(orbits[0]),
      strength: 1,
    }));
    if (cone.geometry !== 'spherical')
      surfaces.push({
        norm: 0,
        colour: NULL_COLOUR,
        strength: cone.geometry === 'hyperbolic' ? 0.55 : 5,
      });
    for (const { norm, colour, strength } of surfaces) {
      const mesh = new Mesh(
        this.sheet,
        this.material(shellVertex, shellFragment, {
          uNorm: { value: norm },
          uColour: { value: new Vector3(...rgb(colour)) },
          uStrength: { value: strength },
        }),
      );
      mesh.userData.strength = strength;
      mesh.frustumCulled = false;
      this.shells.push(mesh);
      this.scene.add(mesh);
    }
  }

  private clearShells(): void {
    for (const s of this.shells) {
      this.scene.remove(s);
      s.material.dispose();
    }
    this.shells = [];
  }

  /** The angle round the axis from which the picture is seen: the disk has one of its own. */
  private get heading(): number {
    const c = smooth(0.05, 0.95, this.flat);
    const around = Math.atan2(Math.sin(this.azimuth), Math.cos(this.azimuth));
    return around * (1 - c) + this.turn * c;
  }

  /** Whether the picture is the disk rather than the space. */
  private get isFlat(): boolean {
    return this.flat > 0.6;
  }

  private drag(from: Point, to: Point, boosting: boolean): void {
    const c = this.cone;
    if (!c) return;
    this.returning = false;
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    if (!boosting) {
      if (this.isFlat) {
        const { cx, cy } = this.disk();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.turn -= Math.atan2(
          Math.sin(angle(to) - angle(from)),
          Math.cos(angle(to) - angle(from)),
        );
        return;
      }
      this.azimuth -= dx * 0.0062;
      this.polar = Math.min(Math.max(this.polar - dy * 0.0062, 0.02), Math.PI - 0.02);
      return;
    }
    const next = this.isFlat
      ? dragDisk(c.geometry, this.move, this.toDisk(from), this.toDisk(to))
      : boost(c.geometry, this.move, this.ground(dx, dy), BOOST_PER_PX);
    this.move = clampBoost(c.geometry, this.move, next);
    this.onMove(rapidity(c.geometry, this.move));
  }

  /** A movement on the screen as one in the horizontal plane of the root space. */
  private ground(dx: number, dy: number): [number, number] {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    // Right on the screen, and towards the viewer, in the coordinates (x, y).
    return [c * dx - s * dy, -s * dx - c * dy];
  }

  /** Coordinates of a pixel in the disk, once the picture is one. */
  private toDisk({ x, y }: Point): [number, number] {
    const { cx, cy, radius } = this.disk();
    const [u, v] = [(x - cx) / radius, -(y - cy) / radius];
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    return [c * u + s * v, c * v - s * u];
  }

  private disk() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const radius = height / 2 / (HALF * this.distance(1));
    return { cx: free / 2, cy: height / 2 - LIFT, radius };
  }

  /** Distance of the camera from its target when the picture is flat to the degree `flat`. */
  private distance(flat: number): number {
    const { width, height, inset } = this.stage;
    const narrow = Math.max(1, height / (width - inset));
    const frame = FRAME_CONE + (FRAME_DISK - FRAME_CONE) * flat;
    return (frame / HALF / this.zoom) * narrow;
  }

  private draw(): boolean {
    const cone = this.cone;
    if (!cone) return false;
    const dt = this.clock.tick();
    const gliding = this.gestures.step();
    const moving = this.follow(dt);
    const spin = this.spinning && !this.still && !this.pointed && this.wanted.flat === 0;
    if (spin) this.azimuth += (SPIN * dt) / 1000;

    const u = this.shared;
    const dpr = this.stage.pixelRatio;
    const { width, height, inset } = this.stage;
    u.uTop.value = this.top;
    u.uUnit.value = 1 / this.top;
    u.uFlat.value = this.flat;
    u.uDpr.value = dpr;
    u.uViewport.value.set(width * dpr, height * dpr);
    set(u.uMove.value, this.move);
    set(u.uBack.value, inverse3(this.move));
    u.uBead.value = Math.min(BEAD / this.top, BEAD_MAX) * (1 - 0.25 * this.flat);
    u.uRing.value = Math.max(1, Math.round(this.top / cone.step / 9)) * cone.step;
    const spherical = cone.geometry === 'spherical';
    u.uMirrors.value = spherical ? 0.5 + 0.4 * this.flat : 0.85 * smooth(0.35, 0.75, this.flat);
    u.uRim.value = spherical ? 0 : smooth(0.05, 0.4, this.flat);
    for (const s of this.shells) {
      const fade = spherical ? 1 : 1 - smooth(0.05, 0.55, this.flat);
      s.material.uniforms.uStrength.value = s.userData.strength * fade;
      s.visible = fade > 0;
    }
    this.mirrors.visible = u.uMirrors.value > 0 || u.uRim.value > 0;

    // The camera turns to look down on the disk as the picture flattens.
    const c = smooth(0.05, 0.95, this.flat);
    const polar = this.polar * (1 - c) + 0.0001;
    const distance = this.distance(c);
    const [sp, cp] = [Math.sin(polar), Math.cos(polar)];
    const [sa, ca] = [Math.sin(this.heading), Math.cos(this.heading)];
    const target = spherical ? 0 : c;
    // World axes: x to the right, t up, y away from the viewer at azimuth 0.
    this.camera.position.set(-sa * sp * distance, target + cp * distance, ca * sp * distance);
    this.camera.up.set(sa * cp, sp, -ca * cp);
    this.camera.lookAt(0, target, 0);
    this.camera.aspect = (width + inset) / height;
    this.camera.setViewOffset(width + inset, height, inset, LIFT, width, height);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    u.uPixels.value = (height * dpr) / 2 / HALF;
    u.uDepth.value.set(distance - 1.2, distance + 1.2);
    this.stage.renderer.render(this.scene, this.camera);
    return this.clock.goesOn(gliding || moving || spin);
  }

  /** Ease towards what the controls ask for; true while there is some way to go. */
  private follow(dt: number): boolean {
    const k = 1 - Math.exp(-dt / EASE_MS);
    const towards = (from: number, to: number, eps: number) =>
      Math.abs(to - from) < eps ? to : from + (to - from) * k;
    this.top = towards(this.top, this.wanted.top, 1e-3 * this.wanted.top);
    this.flat = towards(this.flat, this.wanted.flat, 1e-3);
    if (this.returning && this.cone) {
      this.move = relax(this.cone.geometry, this.move, k);
      const r = rapidity(this.cone.geometry, this.move);
      if (r < 1e-3) {
        this.move = identity(3);
        this.returning = false;
      }
      this.onMove(this.returning ? r : 0);
    }
    return this.returning || this.top !== this.wanted.top || this.flat !== this.wanted.flat;
  }

  /** Name the root nearest the pointer: a point, or in the disk the mirror of a real root. */
  private hover = (e: PointerEvent): void => {
    const cone = this.cone;
    if (e.buttons || !cone || this.flat !== this.wanted.flat) return this.unhover();
    const rect = this.stage.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const found = this.pick(cone, x, y);
    this.name(found);
    this.onHover(found && { ...found, x, y, width: this.stage.width });
    this.stage.invalidate();
  };

  private pick(cone: RootCone, x: number, y: number): { index: number; negative: boolean } | null {
    const { width, height } = this.stage;
    const m = this.camera.projectionMatrix.clone().multiply(this.camera.matrixWorldInverse);
    const at = new Vector3();
    const flat = this.isFlat && cone.geometry !== 'spherical';
    let best: { index: number; negative: boolean } | null = null;
    let nearest = 12 * 12;
    const p: Vec = [0, 0, 0];
    for (let r = 0; r < cone.count; r++) {
      const real = cone.norms[r] > 0;
      if (flat && (real || cone.geometry === 'euclidean')) continue;
      for (let k = 0; k < 3; k++) p[k] = cone.points[3 * r + k];
      const q = apply(this.move, p);
      if (cone.geometry !== 'spherical' && Math.abs(q[0]) > this.top * 1.001) continue;
      for (const sign of flat ? [1] : [1, -1]) {
        if (flat) {
          const k = [q[1] / q[0], q[2] / q[0]];
          const s = 1 + Math.sqrt(Math.max(1 - k[0] ** 2 - k[1] ** 2, 0));
          at.set(k[0] / s, 1, -k[1] / s);
        } else at.set(q[1], q[0], -q[2]).multiplyScalar(sign / this.top);
        at.applyMatrix4(m);
        const d = (((at.x + 1) / 2) * width - x) ** 2 + (((1 - at.y) / 2) * height - y) ** 2;
        // Of roots at the same place the lowest is named.
        if (d < nearest - 0.5) [best, nearest] = [{ index: r, negative: sign < 0 }, d];
      }
    }
    return best ?? (flat ? this.pickMirror(cone, x, y) : null);
  }

  /** The mirror nearest a point of the disk, from the distance of the point to its geodesic. */
  private pickMirror(
    cone: RootCone,
    x: number,
    y: number,
  ): { index: number; negative: boolean } | null {
    const z = this.toDisk({ x, y });
    const r2 = z[0] ** 2 + z[1] ** 2;
    if (r2 > 0.995) return null;
    const hyperbolic = cone.geometry === 'hyperbolic';
    const X = hyperbolic
      ? [(1 + r2) / (1 - r2), (2 * z[0]) / (1 - r2), (2 * z[1]) / (1 - r2)]
      : [1, z[0], z[1]];
    // Pixels per unit of length in the model at that point.
    const scale = this.disk().radius * (hyperbolic ? (1 - r2) / 2 : 1);
    let best = -1;
    let nearest = 6;
    for (const r of this.lineOf.keys()) {
      const q = apply(this.move, Array.from(cone.points.subarray(3 * r, 3 * r + 3)));
      const d =
        (scale * Math.abs(q[1] * X[1] + q[2] * X[2] - q[0] * X[0])) / Math.sqrt(cone.norms[r]);
      if (d < nearest - 0.5) [best, nearest] = [r, d];
    }
    return best < 0 ? null : { index: best, negative: false };
  }

  /** Pick out the root the pointer names, as a point or as a mirror. */
  private name(root: { index: number; negative: boolean } | null): void {
    this.pointed = root !== null;
    this.shared.uPicked.value.set(root?.index ?? -1, root?.negative ? -1 : 1);
    this.shared.uLine.value =
      root && this.mirrors.visible ? (this.lineOf.get(root.index) ?? -1) : -1;
  }

  private unhover = (): void => {
    this.name(null);
    this.onHover(null);
    this.stage.invalidate();
  };
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

function set(m: Matrix3, a: Mat): void {
  m.set(a[0][0], a[0][1], a[0][2], a[1][0], a[1][1], a[1][2], a[2][0], a[2][1], a[2][2]);
}
