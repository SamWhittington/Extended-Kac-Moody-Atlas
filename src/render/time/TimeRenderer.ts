import { OrthographicCamera, Vector2 } from 'three';
import type { ComplexTime, ComplexTimeQuery } from '../../engine/api';
import { valueAt, type TimeValue } from '../../math/complexTime';
import { FrameClock } from '../clock';
import { Gestures, type Point } from '../disk/gestures';
import { Stage } from '../stage';
import { nearest } from './bounds';
import { Layer, Paint, type Placing } from './Layer';

type Window = ComplexTimeQuery['window'];

/** The tiles that the picture wants, of the algebra of this name. */
export interface Wanted {
  name: string;
  window: Window;
}

/** What is under the pointer, at (x, y) in CSS pixels. */
export interface TimeHover {
  t: [number, number];
  /** Null where the solution was not found. */
  value: TimeValue | null;
  x: number;
  y: number;
  /** The time from one pixel to the next. */
  apart: number;
}

/** What is seen: a centre, from that of the first picture and in units of its radius; and how large. */
interface Look extends Point {
  zoom: number;
}

const HOME: Look = { x: 0, y: 0, zoom: 1 };
/** The interval of times seen at first takes up this share of the width. */
const FIT = 0.86;
/** Poles are drawn down to about this distance from each other (CSS pixels). */
const LEAST = 1;
/**
 * The tiles asked for reach further than the picture by this share of it on each side: less while
 * the solution changes from frame to frame.
 */
const MARGIN = { still: 0.3, brief: 0.04 };
/** New ones are asked for when the scale has changed by this factor. */
const RESCALE = 1.35;
const ZOOM = { min: 0.25, max: 1e9 };
const FURTHEST = 30;
/**
 * The picture reaches at least so far in from the border of the screen, as a share of the way to
 * the middle. It cannot be pushed further away; when it flows away the screen follows, coming
 * nearer by a factor of e in so many ms.
 */
const REACH = 0.5;
const BACK_MS = 130;
const STEP_BACK = 4;
const FADE_MS = 280;
/** A pole within this distance of the pointer is named (CSS pixels). */
const NEAR = 16;

/** The Toda chain in the plane of complex times. */
export class TimeRenderer {
  private readonly stage: Stage;
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly paint = new Paint();
  private readonly gestures: Gestures;
  private readonly clock = new FrameClock();
  private look = HOME;
  private layer: Layer | null = null;
  /** The layer that fades away, as it was seen last. */
  private old: { layer: Layer; look: Look | null } | null = null;
  private fade = 1;
  private name = '';
  /** On the way to a first picture that is not here yet. */
  private opening = false;
  /** The windows asked for last, and shown. */
  private asked: Window | null = null;
  private shown: Window | null = null;
  /** Whether each picture is soon to give way to the next. */
  private brief = false;

  constructor(
    host: HTMLElement,
    private readonly onWanted: (wanted: Wanted) => void,
    private readonly onHover: (hover: TimeHover | null) => void,
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.ask(),
      { adaptive: true },
    );
    this.stage.renderer.autoClear = false;
    this.gestures = new Gestures(this.stage.canvas, {
      drag: (from, to) => this.drag(from, to),
      rotate: (from, to) => this.drag(from, to),
      zoom: (at, factor) => this.zoomAt(at, factor),
      reset: this.reset,
      changed: this.stage.invalidate,
    });
    this.stage.canvas.addEventListener('pointermove', this.hover);
    this.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  /** Turn to an algebra. */
  open(name: string): void {
    this.name = name;
    this.shown = null;
    this.reset();
  }

  /** Go to the first picture. If it is not here yet, what is shown stays until show() brings it. */
  reset = (): void => {
    this.gestures.stop();
    this.unhover();
    this.opening = true;
    this.asked = null;
    this.ask();
    if (!same(this.shown, this.asked)) return;
    this.opening = false;
    this.look = HOME;
    this.stage.invalidate();
  };

  setBrief(brief: boolean): void {
    this.brief = brief;
    this.asked = null;
    this.ask();
    this.stage.invalidate();
  }

  /** Show a solution in the window asked for. A rough one takes its place at once, others fade in. */
  show(data: ComplexTime, window: Window, rough: boolean): void {
    if (this.opening && !same(window, this.asked)) return;
    this.shown = window;
    this.old?.layer.dispose();
    this.old = this.layer && { layer: this.layer, look: this.opening ? this.look : null };
    if (this.opening) this.look = HOME;
    this.opening = false;
    this.layer = new Layer(data, this.paint);
    this.fade = rough ? 1 : 0;
    this.unhover();
    this.stage.invalidate();
    // The poles have flowed away and left the dark: step back until there is something to be seen.
    const { x, y, zoom } = this.look;
    if (zoom > 1 && !nearest(data, [0, 0], [1, 1])) this.go(x, y, zoom / STEP_BACK);
  }

  dispose(): void {
    this.stage.canvas.removeEventListener('pointermove', this.hover);
    this.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.gestures.dispose();
    this.old?.layer.dispose();
    this.layer?.dispose();
    this.paint.dispose();
    this.stage.dispose();
  }

  /** CSS pixels to the radius of the first picture. */
  private scaleOf({ zoom }: Look): number {
    return (FIT / 2) * (this.stage.width - this.stage.inset) * zoom;
  }

  /** The point shown at a place of the screen. */
  private pointAt({ x, y }: Point, look: Look): Point {
    const { width, height, inset } = this.stage;
    const scale = this.scaleOf(look);
    return {
      x: look.x + (x - (width - inset) / 2) / scale,
      y: look.y - (y - height / 2) / scale,
    };
  }

  private drag(from: Point, to: Point): void {
    const scale = this.scaleOf(this.look);
    this.go(this.look.x - (to.x - from.x) / scale, this.look.y + (to.y - from.y) / scale);
    this.comeBack(1);
  }

  /** Enlarge about the point under the pointer, or if that is in the dark the nearest one drawn. */
  private zoomAt(point: Point, factor: number): void {
    const held = this.nearest(this.pointAt(point, this.look), 1, 1);
    const zoom = Math.min(Math.max(this.look.zoom * factor, ZOOM.min), ZOOM.max);
    const k = this.look.zoom / zoom;
    const { x, y } = this.look;
    this.go(held.x + (x - held.x) * k, held.y + (y - held.y) * k, zoom);
  }

  /** The point of the picture nearest to one of the plane (see bounds); that itself without any. */
  private nearest(p: Point, across: number, up: number): Point {
    if (!this.layer) return p;
    const { x, r } = this.layer.data.home;
    const found = nearest(this.layer.data, [x + r * p.x, r * p.y], [across, up]);
    return found ? { x: (found[0] - x) / r, y: found[1] / r } : p;
  }

  /** Go a part of the way back to the picture where it is all but out of sight; false if it is not. */
  private comeBack(part: number): boolean {
    // Nothing is known yet of what comes into sight on the way out.
    if (this.opening || !this.shown || this.shown.w < this.seen(this.look).w) return false;
    const { width, height, inset } = this.stage;
    const scale = this.scaleOf(this.look);
    const across = ((1 - REACH) * (width - inset)) / 2 / scale;
    const up = ((1 - REACH) * height) / 2 / scale;
    const { x, y } = this.look;
    const p = this.nearest(this.look, across, up);
    const away = Math.hypot((p.x - x) / across, (p.y - y) / up);
    if (away < 1.002) return false;
    const way = (1 - 1 / away) * part;
    this.go(x + (p.x - x) * way, y + (p.y - y) * way);
    return true;
  }

  /** The part of the plane on the screen: its centre and half its sides. */
  private seen(look: Look) {
    const { width, height } = this.stage;
    const scale = this.scaleOf(look);
    const middle = this.pointAt({ x: width / 2, y: height / 2 }, look);
    return { ...middle, w: width / 2 / scale, h: height / 2 / scale };
  }

  private go(x: number, y: number, zoom = this.look.zoom): void {
    const within = (c: number) => Math.min(Math.max(c, -FURTHEST), FURTHEST);
    this.look = { x: within(x), y: within(y), zoom };
    this.unhover();
    if (!this.opening) this.ask();
    this.stage.invalidate();
  }

  /** Ask for the tiles of what is in sight, unless those asked for last will do. */
  private ask(): void {
    if (this.stage.width < 2 || !this.name) return;
    const look = this.opening ? HOME : this.look;
    const seen = this.seen(look);
    const least = LEAST / this.scaleOf(look);
    const last = this.asked;
    if (last && contains(last, seen) && Math.max(least / last.least, last.least / least) < RESCALE)
      return;
    const room = 1 + 2 * (this.brief ? MARGIN.brief : MARGIN.still);
    this.asked = { ...seen, w: seen.w * room, h: seen.h * room, least };
    this.onWanted({ name: this.name, window: this.asked });
  }

  private draw(): boolean {
    const ms = this.clock.tick();
    const back = this.comeBack(1 - Math.exp(-ms / BACK_MS));
    const moving = this.gestures.step() || back;
    this.fade = Math.min(1, this.fade + ms / FADE_MS);
    const share = this.fade * this.fade * (3 - 2 * this.fade);
    if (this.fade === 1) {
      this.old?.layer.dispose();
      this.old = null;
    }
    this.stage.renderer.clear();
    if (this.old) this.paintLayer(this.old.layer, this.old.look ?? this.look, 1 - share);
    if (this.layer) this.paintLayer(this.layer, this.look, share);
    return this.clock.goesOn(moving || this.fade < 1 || this.brief);
  }

  private paintLayer(layer: Layer, look: Look, share: number): void {
    const { width, height, inset, pixelRatio: dpr, renderer } = this.stage;
    const { home } = layer.data;
    const placing: Placing = {
      x: home.x + home.r * look.x,
      y: home.r * look.y,
      scale: (this.scaleOf(look) / home.r) * dpr,
      size: new Vector2(width * dpr, height * dpr),
      middle: new Vector2(((width - inset) / 2) * dpr, (height / 2) * dpr),
      dpr,
    };
    layer.draw(renderer, this.camera, placing, share);
  }

  private hover = (e: PointerEvent): void => {
    if (e.buttons || !this.layer) return this.unhover();
    const rect = this.stage.canvas.getBoundingClientRect();
    const [x, y] = [e.clientX - rect.left, e.clientY - rect.top];
    const { home } = this.layer.data;
    const p = this.pointAt({ x, y }, this.look);
    const t: [number, number] = [home.x + home.r * p.x, home.r * p.y];
    const apart = home.r / this.scaleOf(this.look);
    const value = valueAt(this.layer.data, ...t, NEAR * apart);
    this.onHover({ t, value, x, y, apart });
  };

  private unhover = (): void => this.onHover(null);
}

type Box = { x: number; y: number; w: number; h: number };

const contains = (outer: Box, inner: Box) =>
  Math.abs(inner.x - outer.x) + inner.w <= outer.w &&
  Math.abs(inner.y - outer.y) + inner.h <= outer.h;

const same = (a: Window | null, b: Window | null) => JSON.stringify(a) === JSON.stringify(b);
