import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix4,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector4,
} from 'three';
import type { Honeycomb, Wythoffian } from '../../engine/api';
import { identity, mul, type Mat } from '../../math/forms';
import { ORBIT_COLOURS, orbitColour } from '../../theme';
import { Gestures, type Point } from '../disk/gestures';
import { Stage } from '../stage';
import { handedness, Space, turn } from './flight';
import { fragmentShader, vertexShader } from './shader';

/** Directions of flight that keys and buttons ask for. */
export type Heading = 'forward' | 'back' | 'left' | 'right' | 'up' | 'down';

const HEADINGS: Record<Heading, [axis: number, sign: number]> = {
  forward: [3, 1],
  back: [3, -1],
  right: [1, 1],
  left: [1, -1],
  up: [2, 1],
  down: [2, -1],
};

/** Half the height of the picture, as a slope from the line of sight. */
const VIEW = 0.86;
/** How many times the depth of the mist one sees. */
const FAR = 2.3;
const JOINT = new Color(0.95, 0.97, 1);
/** The thickest beams drawn, by the kind of space: only a hyperbolic one thins them fast. */
const BEAM = { hyperbolic: 0.075, euclidean: 0.056, spherical: 0.045 };
/** Speed when flying (edges per second), and how fast it is taken up and lost (ms). */
const SPEED = 1.1;
const EASE_MS = 190;
/** What a step of the wheel or a pinch adds to the speed. */
const PUSH = 2.6;
/** Joining the axis of the Coxeter element takes this long (ms). */
const JOIN_MS = 1500;
/** Idle sway: its reach (edges), its turn (radians) and its slowness (ms per radian). */
const SWAY = 0.16;
const SWAY_TURN = 0.05;
const SWAY_MS = 2600;

export interface Look {
  /** Index into Honeycomb.uniform. */
  uniform: number;
  axes: boolean;
  /** Thickness of the beams, 1 being as set for the honeycomb. */
  thickness: number;
}

/** A tube about a line: a kind of beam, or the axis. See the shader. */
interface Slot {
  frame: number[];
  end: number[];
  radius: number;
  reach: number;
  colour: Color;
}

const NOWHERE: Slot = {
  frame: Array<number>(8).fill(0),
  end: [0, 0, 0, 0],
  radius: -1,
  reach: 1e9,
  colour: new Color(),
};

function slots(...[a, b, end, radius, reach, colour]: string[]) {
  return {
    [a]: { value: new Matrix4() },
    [b]: { value: new Matrix4() },
    [end]: { value: new Matrix4() },
    [radius]: { value: new Vector4() },
    [reach]: { value: new Vector4() },
    [colour]: { value: new Matrix4() },
  };
}

/** Flight along the axis of the Coxeter element. */
interface Ride {
  base: Mat;
  /** How far along, in steps of w: the picture is the same after each. */
  at: number;
  /** The angle that a step of w turns the camera by. */
  twist: number;
  /** How far the camera has come from where it was, `from`, to the axis, 0 to 1. */
  joined: number;
  from: Mat;
}

/** A honeycomb of a 3-dimensional space seen from inside, in flight. */
export class HoneycombRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    depthTest: false,
    defines: { KAPPA: 0 },
    uniforms: {
      uCov: { value: new Matrix4() },
      uGram: { value: new Matrix4() },
      uForm: { value: new Matrix4() },
      ...slots('uAcrossA', 'uAcrossB', 'uEndWall', 'uRadius', 'uReach', 'uColour'),
      ...slots('uMoreA', 'uMoreB', 'uMoreEnd', 'uMoreRadius', 'uMoreReach', 'uMoreColour'),
      uVertex: { value: new Vector4() },
      uJoint: { value: new Matrix4() },
      uCamera: { value: new Matrix4() },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uFog: { value: 0.4 },
      uFar: { value: 10 },
      uNear: { value: 0.1 },
      uDistant: { value: new Color() },
    },
  });
  private readonly gestures: Gestures;
  private data: Honeycomb | null = null;
  private space: Space | null = null;
  private shown = -1;
  private home: Mat = identity(4);
  private pose: Mat = identity(4);
  /** The length of an edge, the measure of speed and of fog. */
  private unit = 1;
  private readonly held = new Set<Heading>();
  private readonly velocity = [0, 0, 0, 0];
  private ride: Ride | null = null;
  private riding = false;
  private speed = 1;
  private swaying = false;
  private swayed = 0;
  private lastFrame: number | null = null;
  /** Takes the values of a point on the walls back to the point. */
  private fromWalls = new Matrix4();

  constructor(host: HTMLElement) {
    this.stage = new Stage(host, () => this.draw(), undefined, { adaptive: true });
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.look(from, to),
      rotate: (from, to) => {
        const { cx, cy } = this.frame();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.turn(turn(3, angle(from) - angle(to)));
      },
      zoom: (_, factor) => this.push(Math.log(factor) * PUSH),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
  }

  /** Enter a honeycomb of the group; `fresh` when the group is another, seen from its start. */
  show(data: Honeycomb, look: Look): void {
    const group = data !== this.data;
    this.data = data;
    const honeycomb = data.uniform[look.uniform];
    if (group) {
      this.space = new Space(data);
      this.ride = null;
    }
    this.setLook(data, honeycomb, look);
    if (group) {
      this.home = startingPose(honeycomb, this.space!);
      this.reset();
    }
    // Another scene costs another time to draw; a change of thickness hardly does.
    if (group || look.uniform !== this.shown) this.stage.recalibrate();
    else this.stage.invalidate();
    this.shown = look.uniform;
  }

  setRide(on: boolean): void {
    if (on === this.riding) return;
    this.riding = on;
    this.ride = null;
    this.stage.invalidate();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  /** Sway gently about the place one is, so that the depth of the picture shows. */
  setSway(on: boolean): void {
    this.swaying = on;
    this.stage.invalidate();
  }

  /** Fly while the heading is held. */
  hold(heading: Heading, on: boolean): void {
    if (on) this.held.add(heading);
    else this.held.delete(heading);
    this.stage.invalidate();
  }

  release(): void {
    this.held.clear();
  }

  reset = (): void => {
    this.pose = this.home;
    this.ride = null;
    this.velocity.fill(0);
    this.gestures.stop();
    this.stage.invalidate();
  };

  dispose(): void {
    this.gestures.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  private push(amount: number): void {
    this.velocity[3] = Math.max(-6, Math.min(6, this.velocity[3] + amount));
    this.stage.invalidate();
  }

  /** Turn so that what was seen at one point of the screen is seen at the other. */
  private look(from: Point, to: Point): void {
    const { cx, cy, scale } = this.frame();
    const [yaw, pitch] = [
      Math.atan((to.x - cx) / scale) - Math.atan((from.x - cx) / scale),
      Math.atan((to.y - cy) / scale) - Math.atan((from.y - cy) / scale),
    ];
    this.turn(mul(turn(2, -yaw), turn(1, -pitch)));
  }

  private turn(by: Mat): void {
    this.pose = mul(this.pose, by);
    if (this.ride) this.ride.from = mul(this.ride.from, by);
  }

  /** Centre of the free area and pixels per unit of slope, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return { cx: free / 2, cy: height / 2, scale: Math.max(height, 0.8 * free) / (2 * VIEW) };
  }

  private setLook(data: Honeycomb, honeycomb: Wythoffian, look: Look): void {
    const u = this.material.uniforms;
    const κ = this.space!.curvature;
    const S = κ < 0 ? Math.sinh : κ > 0 ? Math.sin : (t: number) => t;
    const arc = κ < 0 ? Math.asinh : κ > 0 ? Math.asin : (t: number) => t;
    const rows = (a: Float64Array, k: number) => Array.from(a.subarray(4 * k, 4 * k + 4));
    u.uCov.value.set(...(Array.from(data.covectors) as Row16));
    // The shader knows a point by its values on the walls: see there.
    this.fromWalls = new Matrix4().copy(u.uCov.value).invert();
    // Its column for wall w: the vector of the reflection in w, by its values on the walls.
    u.uGram.value.fromArray(Array.from(data.vectors)).premultiply(u.uCov.value);
    const form = new Matrix4().makeScale(1, 1, 1);
    form.elements[0] = κ || 1;
    u.uForm.value.copy(this.fromWalls).transpose().multiply(form).multiply(this.fromWalls);
    const finite = honeycomb.place === 'finite';
    const half = finite ? arc(Math.min(honeycomb.edges[0].reach, κ > 0 ? 1 : Infinity)) : 0.5;
    this.unit = 2 * half;
    // Beams are thin enough to see between, and thinner where many meet.
    const valence = honeycomb.valence ?? 8;
    const crowd = Math.min(1, (8 / valence) ** 0.7);
    const beam = Math.min(0.15 * half + 0.01, BEAM[data.geometry]) * crowd * look.thickness;
    // The joint hides the places where beams run into each other: n directions spread evenly are
    // about 3.7/√n apart.
    const joint =
      beam * Math.max(1.85, 1.1 / Math.sin(Math.min(1.8, 3.66 / Math.sqrt(valence)) / 2));
    const beams = honeycomb.edges.map((e) => ({
      frame: e.frame,
      end: rows(data.covectors, e.node),
      radius: S(beam),
      reach: finite ? e.reach : 1e9,
      colour: paint(orbitColour(data.orbits[e.node])),
    }));
    const axis = look.axes ? faceAxis(data, honeycomb) : null;
    const used = new Set(honeycomb.edges.map((e) => data.orbits[e.node] % ORBIT_COLOURS.length));
    const line = axis && {
      frame: axis.frame,
      end: NOWHERE.end,
      radius: S(Math.min(0.036 * half + 0.002, 0.016)),
      reach: 1e9,
      colour: paint(ORBIT_COLOURS[[1, 0, 3, 2].find((c) => !used.has(c)) ?? 3]),
    };
    const ball = { ...NOWHERE, radius: finite ? S(joint) : -1, colour: JOINT };
    this.fill('uAcrossA', 'uAcrossB', 'uEndWall', 'uRadius', 'uReach', 'uColour', [
      beams[0],
      beams[1] ?? NOWHERE,
      line ?? NOWHERE,
      ball,
    ]);
    this.fill('uMoreA', 'uMoreB', 'uMoreEnd', 'uMoreRadius', 'uMoreReach', 'uMoreColour', [
      beams[2] ?? NOWHERE,
      beams[3] ?? NOWHERE,
      NOWHERE,
      NOWHERE,
    ]);
    const [t, ...x] = honeycomb.vertex;
    const V = new Vector4(κ < 0 ? -t : t, x[0], x[1], x[2]);
    u.uVertex.value.copy(V.applyMatrix4(this.fromWalls.clone().transpose()));
    u.uJoint.value
      .set(0, 0, 0, 0, -x[0], 1, 0, 0, -x[1], 0, 1, 0, -x[2], 0, 0, 1)
      .multiply(this.fromWalls);
    const defines = { KAPPA: κ, ...(beams.length > 2 ? { MORE_BEAMS: 1 } : {}) };
    if (JSON.stringify(defines) !== JSON.stringify(this.material.defines)) {
      this.material.defines = defines;
      this.material.needsUpdate = true;
    }
    const density = κ < 0 ? 0.335 * this.unit ** -0.6 : κ > 0 ? 0.3 : 0.17 / this.unit;
    u.uFog.value = density;
    u.uFar.value = Math.min(FAR / density, κ > 0 ? 2 * Math.PI : Infinity);
    u.uNear.value = 0.2 * this.unit;
    // The tone the beams and axes add up to where they are too fine to be told apart.
    u.uDistant.value.copy(beams[0].colour).multiplyScalar(0.2);
    if (line) u.uDistant.value.add(line.colour.clone().multiplyScalar(0.1));
  }

  /** Set the uniforms of four slots, a row of each matrix for a slot. */
  private fill(
    a: string,
    b: string,
    end: string,
    radius: string,
    reach: string,
    colour: string,
    four: Slot[],
  ): void {
    const u = this.material.uniforms;
    const matrix = (row: (s: Slot) => number[]) => four.flatMap(row) as Row16;
    u[a].value.set(...matrix((s) => s.frame.slice(0, 4))).multiply(this.fromWalls);
    u[b].value.set(...matrix((s) => s.frame.slice(4))).multiply(this.fromWalls);
    u[end].value.set(...matrix((s) => s.end)).multiply(this.fromWalls);
    u[radius].value.fromArray(four.map((s) => s.radius));
    u[reach].value.fromArray(four.map((s) => s.reach));
    u[colour].value.fromArray(four.flatMap((s) => [...s.colour.toArray(), 0]));
  }

  private draw(): boolean {
    if (!this.data || !this.space) return false;
    const now = performance.now();
    const ms = this.lastFrame === null ? 0 : Math.min(now - this.lastFrame, 60);
    const turning = this.gestures.step();
    const moving = this.advance(ms);
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const swaying = this.swaying && !still && !this.riding;
    if (swaying) this.swayed += ms / SWAY_MS;
    const pose = swaying ? mul(this.pose, this.sway(this.swayed)) : this.pose;
    u.uCamera.value.set(...(this.space.fold(pose).flat() as Row16));
    this.stage.renderer.render(this.scene, this.camera);
    const more = turning || moving || swaying;
    this.lastFrame = more ? now : null;
    return more;
  }

  private sway(t: number): Mat {
    const reach = SWAY * this.unit;
    return [
      this.space!.shift(1, reach * Math.sin(t)),
      this.space!.shift(2, 0.6 * reach * Math.sin(1.31 * t)),
      turn(2, SWAY_TURN * Math.sin(0.83 * t)),
      turn(3, 0.6 * SWAY_TURN * Math.sin(0.47 * t)),
    ].reduce(mul);
  }

  /** Move by the time since the last frame; true while there is motion left. */
  private advance(ms: number): boolean {
    const space = this.space!;
    const wanted = [0, 0, 0, 0];
    for (const h of this.held) wanted[HEADINGS[h][0]] += HEADINGS[h][1] * SPEED;
    const keep = Math.exp(-ms / EASE_MS);
    let fast = 0;
    for (let k = 1; k < 4; k++) {
      this.velocity[k] = wanted[k] + (this.velocity[k] - wanted[k]) * keep;
      fast = Math.max(fast, Math.abs(this.velocity[k]));
    }
    if (fast < 0.004 && !this.held.size) {
      this.velocity.fill(0);
      fast = 0;
    }
    if (this.riding) return this.advanceRide(ms, fast > 0);
    if (!fast) return this.held.size > 0;
    const step = (ms / 1000) * this.unit * this.speed;
    for (let k = 1; k < 4; k++)
      if (this.velocity[k]) this.pose = mul(this.pose, space.shift(k, this.velocity[k] * step));
    this.pose = space.fold(this.pose);
    return true;
  }

  /** Along the axis of w, looking about freely; flying on its own leaves the axis. */
  private advanceRide(ms: number, pushed: boolean): boolean {
    const space = this.space!;
    const { length } = this.data!.ride;
    this.ride ??= this.boardRide();
    const r = this.ride;
    // Keys and the wheel hurry the ride along or turn it back.
    const pace = 0.42 * this.speed + (pushed ? this.velocity[3] : 0);
    r.at = (((r.at + ((ms / 1000) * this.unit * pace) / length) % 1) + 1) % 1;
    const target = mul(r.base, mul(space.shift(3, r.at * length), turn(3, r.at * r.twist)));
    if (r.joined < 1) {
      r.joined = Math.min(1, r.joined + ms / JOIN_MS);
      const s = r.joined * r.joined * (3 - 2 * r.joined);
      this.pose = mul(r.from, space.part(space.between(r.from, target), s));
      if (r.joined === 1) r.from = identity(4);
    } else {
      // What has been turned by hand since is kept as an offset from the line of the ride.
      this.pose = mul(target, r.from);
    }
    return true;
  }

  /** The image of the axis nearest the camera, and the place on it. */
  private boardRide(): Ride {
    const space = this.space!;
    const { frame, length, turn: angle } = this.data!.ride;
    const axis = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((k) => frame[4 * k + i]));
    this.pose = space.fold(this.pose);
    const hand = handedness(this.pose);
    let [best, cost] = [null as Ride | null, Infinity];
    for (let n = 0; n < 48; n++) {
      const [along, twisted] = [(n / 48) * length, (n / 48) * angle];
      let at = space.fold(mul(axis, mul(space.shift(3, along), turn(3, twisted))));
      // Seen through a mirror, w turns the other way: so it is for a camera of the other hand.
      const sign = handedness(at) === hand ? 1 : -1;
      at = at.map((row) => [row[0], sign * row[1], row[2], row[3]]);
      const way = space.between(this.pose, at);
      // A turn about the axis commutes with w: start the ride the way up that the camera is.
      const roll = Math.atan2(way[1][2] - way[2][1], way[1][1] + way[2][2]);
      const c = space.distance(way) / this.unit + 0.5 * (1 - way[3][3]);
      if (c >= cost) continue;
      const back = mul(turn(3, roll - sign * twisted), space.shift(3, -along));
      best = {
        base: mul(at, back),
        twist: sign * angle,
        at: n / 48,
        joined: 0,
        from: this.pose,
      };
      cost = c;
    }
    return best!;
  }
}

/** A colour of the theme as the shader mixes it: by its display values. */
const paint = (colour: string) => new Color(colour).convertLinearToSRGB();

type Row16 = Parameters<Matrix4['set']>;

/** The line through the faces of highest symmetry: where the two mirrors of such a face meet. */
function faceAxis(data: Honeycomb, honeycomb: Wythoffian) {
  const ringed = (i: number) => honeycomb.ring & (1 << i);
  const faces = data.axes.filter(({ nodes: [i, j], m }) => m > 2 && (ringed(i) || ringed(j)));
  return faces.sort((a, b) => b.m - a.m)[0] ?? null;
}

/** Where the flight begins: at the honeycomb's viewpoint, looking at its joint. */
function startingPose({ view }: Wythoffian, space: Space): Mat {
  const columns = space.frameAt(view.from, view.to, [0.1, 0.3, 1]);
  return space.fold([0, 1, 2, 3].map((i) => columns.map((c) => c[i])));
}
