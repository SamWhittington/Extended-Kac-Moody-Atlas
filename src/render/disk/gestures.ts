import { LONGEST_MS } from '../clock';

export interface Point {
  x: number;
  y: number;
}

/** What gestures do; points are CSS pixels relative to the element. */
export interface GestureTarget {
  /** Move what is shown at `from` to `to`. */
  drag(from: Point, to: Point): void;
  /** Turn by the angle swept from `from` to `to` about the centre of the picture. */
  rotate(from: Point, to: Point): void;
  zoom(at: Point, factor: number): void;
  reset(): void;
  /** A click; the second press of a double-click is none. */
  tap?(at: Point): void;
  /** Something changed: draw a frame. */
  changed(): void;
}

/** Inertia decays with this time constant (ms) and stops below this speed (px/ms). */
const GLIDE_MS = 320;
const MIN_SPEED = 0.01;

/** A press this short (ms) that moves less than this (CSS pixels) is a tap. */
const TAP_MS = 400;
const TAP_MOVE = 5;

/**
 * Pointer gestures on an element: drag with inertia, shift- or right-drag to rotate, wheel and
 * pinch to zoom, double-click to reset.
 */
export class Gestures {
  private readonly pointers = new Map<number, Point>();
  private velocity = { x: 0, y: 0, t: 0 };
  private glide: (Point & { vx: number; vy: number; t: number }) | null = null;
  private rotating = false;
  private press: (Point & { t: number }) | null = null;

  constructor(
    private readonly el: HTMLElement,
    private readonly target: GestureTarget,
  ) {
    el.addEventListener('pointerdown', this.down);
    el.addEventListener('pointermove', this.move);
    el.addEventListener('pointerup', this.up);
    el.addEventListener('pointercancel', this.up);
    el.addEventListener('wheel', this.wheel, { passive: false });
    el.addEventListener('dblclick', this.target.reset);
    el.addEventListener('contextmenu', prevent);
  }

  /** Advance the inertia by one frame; true while it lasts. */
  step(): boolean {
    const s = this.glide;
    if (!s) return false;
    const now = performance.now();
    const dt = Math.min(now - s.t, LONGEST_MS);
    // The whole way of a decaying speed, so that few long steps end where many short ones do.
    const way = GLIDE_MS * (1 - Math.exp(-dt / GLIDE_MS));
    const next = { x: s.x + s.vx * way, y: s.y + s.vy * way };
    this.target.drag(s, next);
    const decay = Math.exp(-dt / GLIDE_MS);
    this.glide = { ...next, vx: s.vx * decay, vy: s.vy * decay, t: now };
    if (Math.hypot(this.glide.vx, this.glide.vy) < MIN_SPEED) this.glide = null;
    return this.glide !== null;
  }

  stop(): void {
    this.glide = null;
  }

  dispose(): void {
    const el = this.el;
    el.removeEventListener('pointerdown', this.down);
    el.removeEventListener('pointermove', this.move);
    el.removeEventListener('pointerup', this.up);
    el.removeEventListener('pointercancel', this.up);
    el.removeEventListener('wheel', this.wheel);
    el.removeEventListener('dblclick', this.target.reset);
    el.removeEventListener('contextmenu', prevent);
  }

  private local(e: PointerEvent | WheelEvent): Point {
    const rect = this.el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private down = (e: PointerEvent): void => {
    const p = this.local(e);
    const { press } = this;
    const again = press && e.timeStamp - press.t < TAP_MS && near(p, press);
    this.press = e.isPrimary && e.button === 0 && !again ? { ...p, t: e.timeStamp } : null;
    this.el.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, p);
    this.rotating = e.shiftKey || e.button === 2;
    this.glide = null;
    this.velocity = { x: 0, y: 0, t: performance.now() };
  };

  private move = (e: PointerEvent): void => {
    const last = this.pointers.get(e.pointerId);
    if (!last) return;
    const p = this.local(e);
    if (this.pointers.size === 2) {
      // Pinch: zoom about the midpoint of the two fingers.
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      this.target.zoom(
        { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 },
        after / Math.max(before, 1),
      );
    } else if (this.rotating) {
      this.target.rotate(last, p);
    } else {
      this.target.drag(last, p);
      // Velocity for the inertia, smoothed over the last ~60 ms.
      const now = performance.now();
      const dt = Math.max(now - this.velocity.t, 1);
      const k = Math.min(dt / 60, 1);
      this.velocity = {
        x: (1 - k) * this.velocity.x + (k * (p.x - last.x)) / dt,
        y: (1 - k) * this.velocity.y + (k * (p.y - last.y)) / dt,
        t: now,
      };
    }
    this.pointers.set(e.pointerId, p);
    this.target.changed();
  };

  private up = (e: PointerEvent): void => {
    const { press } = this;
    const end = this.local(e);
    if (e.type === 'pointerup' && press && e.timeStamp - press.t < TAP_MS && near(end, press))
      this.target.tap?.(end);
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    const recent = performance.now() - this.velocity.t < 80;
    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (p && !this.rotating && this.pointers.size === 0 && recent && speed > 0.05) {
      this.glide = { ...p, vx: this.velocity.x, vy: this.velocity.y, t: performance.now() };
      this.target.changed();
    }
  };

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.target.zoom(this.local(e), Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
  };
}

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) < TAP_MOVE;
const prevent = (e: Event) => e.preventDefault();
