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
import type { Enamel } from '../../engine/api';
import { identity, mul, type Mat, type Vec } from '../../math/forms';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { rotationAbout } from '../marbles/moebius';
import type { Row16 } from '../matrix';
import { Stage } from '../stage';
import { ENAMELS, type EnamelName } from './palette';
import { fragmentShader, vertexShader } from './shader';
import { boost, Sphere, spun, type Panel } from './sphere';

/** The camera stands here on the z axis; the ball fits this slope of the picture. */
const EYE = 4.6;
const SLOPE = 0.25;
/** The ball turns by this much on its own (radians per second). */
const SPIN = 0.09;
/** Magnification follows the wheel with this delay (ms). */
const GLIDE_MS = 90;
/** The dive goes this far along the axis in a second, and joins it in this time (ms). */
const DIVE = 0.42;
const JOIN_MS = 1800;
/** Colours go on by so many for each unit of distance. */
const FLOW = 1.15;

export interface EnamelLook {
  palette: EnamelName;
  /** Rays engraved in the ground beneath the enamel. */
  engraved: boolean;
}

/** What is under the pointer, and where that is on the screen. */
export interface EnamelPick {
  panel: Panel | null;
  x: number;
  y: number;
  width: number;
}

/** The sphere at infinity of a reflection group, in enamel and gold. */
export class EnamelRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      uPlace: { value: new Matrix4() },
      uGram: { value: new Matrix4() },
      uMissing: { value: new Vector4() },
      uCentre: { value: new Vector4() },
      uInradius: { value: 1 },
      uCrown: { value: 1 },
      uParity: { value: 1 },
      uEnamel: { value: ENAMELS.royal.map(paint) },
      uScheme: { value: new Vector2() },
      uEngraved: { value: 0 },
      uInside: { value: new Matrix4() },
      uRoundA: { value: new Matrix4() },
      uRoundB: { value: new Matrix4() },
      uMiddle: { value: new Vector2() },
      uScale: { value: 1 },
      uDpr: { value: 1 },
    },
  });
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private sphere: Sphere | null = null;
  /** From the picture to the space of the group: the centre of the ball and its axes, as columns. */
  private pose: Mat = identity(4);
  /** Magnification still to come (its logarithm), and the point of the sphere about which. */
  private pending = { amount: 0, at: [0, 0, 1] };
  private spinning = false;
  private diving = false;
  private dive: { at: number; joined: number; from: Mat; hand: number } | null = null;
  private pressed = false;
  /** Where the pointer rests, and what was last told of it. */
  private pointer: Point | null = null;
  private pointed = '';

  constructor(
    host: HTMLElement,
    private readonly on: { hover(pick: EnamelPick | null): void },
  ) {
    this.stage = new Stage(host, () => this.draw(), undefined, { adaptive: true });
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    const canvas = this.stage.canvas;
    this.gestures = new Gestures(canvas, {
      drag: (from, to) => this.roll(from, to),
      rotate: (from, to) => {
        const { cx, cy } = this.frame();
        const angle = (p: Point) => Math.atan2(cy - p.y, p.x - cx);
        this.turn(rotationAbout([0, 0, 1], angle(to) - angle(from)));
      },
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: () => this.reset(),
      changed: this.stage.invalidate,
    });
    canvas.addEventListener('pointerdown', this.press);
    canvas.addEventListener('pointerup', this.lift);
    canvas.addEventListener('pointermove', this.hover);
    canvas.addEventListener('pointerleave', this.leave);
  }

  /** Show a group from its start. */
  show(data: Enamel): void {
    this.sphere = new Sphere(data);
    const u = this.material.uniforms;
    u.uGram.value.set(...(this.sphere.gram.flat() as Row16));
    u.uMissing.value.fromArray([0, 1, 2, 3].map((i) => (i < data.count ? 0 : 1e9)));
    u.uCentre.value.fromArray(this.sphere.centre);
    // A row for each part of the panel.
    const none = [0, 0, 0, 0];
    const rows = (row: (p: Sphere['parts'][number]) => Vec) =>
      [0, 1, 2, 3].flatMap((i) => (this.sphere!.parts[i] ? row(this.sphere!.parts[i]) : none));
    u.uInside.value.set(...(rows((p) => p.inside) as Row16));
    u.uRoundA.value.set(...(rows((p) => p.round[0]) as Row16));
    u.uRoundB.value.set(...(rows((p) => p.round[1]) as Row16));
    u.uInradius.value = data.inradius;
    u.uCrown.value = data.crown;
    u.uScheme.value.set(...(data.longest === null ? [FLOW, 0] : [0, 1]));
    this.reset();
    this.leave();
    this.stage.recalibrate();
  }

  setLook({ palette, engraved }: EnamelLook): void {
    const u = this.material.uniforms;
    u.uEnamel.value = ENAMELS[palette].map(paint);
    u.uEngraved.value = engraved ? 1 : 0;
    this.stage.invalidate();
  }

  setSpin(on: boolean): void {
    this.spinning = on;
    this.stage.invalidate();
  }

  /** Fall towards a limit point for ever, along the axis of the Coxeter element. */
  setDive(on: boolean): void {
    this.diving = on;
    this.dive = null;
    this.stage.invalidate();
  }

  reset = (): void => {
    if (this.sphere) this.pose = this.sphere.start;
    this.pending.amount = 0;
    this.dive = null;
    this.gestures.stop();
    this.stage.invalidate();
  };

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.press);
    canvas.removeEventListener('pointerup', this.lift);
    canvas.removeEventListener('pointermove', this.hover);
    canvas.removeEventListener('pointerleave', this.leave);
    this.gestures.dispose();
    this.material.dispose();
    this.stage.dispose();
  }

  /** Centre of the picture and pixels per unit of slope, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    return { cx: free / 2, cy: height / 2, scale: Math.min(free, height) / 2 / SLOPE };
  }

  private draw(): boolean {
    const { sphere } = this;
    if (!sphere) return false;
    const ms = this.clock.tick();
    let moving = this.gestures.step();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.diving && sphere.data.dive) {
      moving = true;
      this.advanceDive(ms);
    } else {
      if (Math.abs(this.pending.amount) > 1e-3) {
        moving = true;
        this.magnify(this.pending.amount * (1 - Math.exp(-ms / GLIDE_MS)));
      } else this.pending.amount = 0;
      if (this.spinning && !still && !this.pressed) {
        moving = true;
        this.turn(rotationAbout([0, 1, 0], (SPIN * ms) / 1000));
      }
    }
    this.pose = sphere.fold(this.pose);
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uMiddle.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    u.uPlace.value.set(...(mul(sphere.walls, this.pose).flat() as Row16));
    u.uParity.value = sphere.parity(this.pose);
    this.stage.renderer.render(this.scene, this.camera);
    if (moving) this.point();
    return this.clock.goesOn(moving);
  }

  /** Turn the picture by a rotation of the view. */
  private turn(by: Mat): void {
    this.pose = mul(this.pose, spun(by));
    if (this.dive) this.dive.from = mul(this.dive.from, spun(by));
  }

  private roll(from: Point, to: Point): void {
    const [dx, dy] = [to.x - from.x, to.y - from.y];
    const size = Math.hypot(dx, dy);
    if (!size) return;
    const angle = (size / this.frame().scale) * (EYE - 1);
    this.turn(rotationAbout([dy / size, dx / size, 0], angle));
  }

  private zoomAt(at: Point, factor: number): void {
    const p = this.pointAt(at, true)!;
    this.pending = { amount: this.pending.amount + Math.log(factor), at: p };
    this.stage.invalidate();
  }

  /** Magnify the sphere at a point of it, which stays, unless there would be nothing more to see. */
  private magnify(amount: number): void {
    const next = this.sphere!.fold(mul(this.pose, boost(this.pending.at.map((x) => amount * x))));
    if (this.sphere!.astray(next) && this.sphere!.further(next, this.pose)) {
      this.pending.amount = 0;
      return;
    }
    this.pose = next;
    this.pending.amount -= amount;
  }

  private advanceDive(ms: number): void {
    const { sphere } = this;
    const { length } = sphere!.data.dive!;
    this.dive ??= { at: 0, joined: 0, from: this.pose, hand: sphere!.handOf(this.pose) };
    const d = this.dive;
    d.at = (d.at + (DIVE * ms) / 1000 / length) % 1;
    const target = sphere!.onAxis(d.at, d.hand);
    if (d.joined < 1) {
      d.joined = Math.min(1, d.joined + ms / JOIN_MS);
      const s = d.joined * d.joined * (3 - 2 * d.joined);
      this.pose = sphere!.partWay(d.from, target, s);
      if (d.joined === 1) d.from = identity(4);
    } else this.pose = mul(target, d.from);
  }

  /** The point of the sphere at a point of the screen; beside it, null or the nearest on the rim. */
  private pointAt({ x, y }: Point, nearest = false): Vec | null {
    const { cx, cy, scale } = this.frame();
    const d = [(x - cx) / scale, (cy - y) / scale, -1];
    const dd = d.reduce((s, c) => s + c * c, 0);
    const middle = EYE / dd;
    const miss = Math.hypot(middle * d[0], middle * d[1], EYE - middle);
    if (miss > 1 && !nearest) return null;
    const t = middle - Math.sqrt(Math.max(1 - miss * miss, 0) / dd);
    const p = [t * d[0], t * d[1], EYE - t];
    const size = Math.hypot(...p);
    return p.map((c) => c / size);
  }

  private local(e: PointerEvent): Point {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private press = (): void => {
    this.pressed = true;
    this.leave();
  };

  private lift = (): void => {
    this.pressed = false;
    this.stage.invalidate();
  };

  private hover = (e: PointerEvent): void => {
    if (e.buttons || e.pointerType === 'touch') return this.leave();
    this.pointer = this.local(e);
    this.point();
  };

  /** Tell what is under the pointer, which may have moved there by itself. */
  private point(): void {
    const { sphere, pointer: at } = this;
    if (!sphere || !at) return;
    const u = this.pointAt(at);
    const pixel = (EYE - 1) / this.frame().scale;
    const panel = u && sphere.find(this.pose, u, pixel);
    const pointed = u ? [at.x, at.y, panel?.part, ...(panel?.word ?? [])].join() : '';
    if (pointed === this.pointed) return;
    this.pointed = pointed;
    this.on.hover(u && { panel, ...at, width: this.stage.width });
  }

  private leave = (): void => {
    this.pointer = null;
    this.pointed = '';
    this.on.hover(null);
  };
}

/** A colour as the shader mixes it: by its display values. */
const paint = (colour: string) => new Color(colour).convertLinearToSRGB();
