import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Matrix3,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';
import type { DiskScene } from '../../engine/api';
import { FACE_COLOURS, orbitColour } from '../../theme';
import { Stage } from '../stage';
import { Navigation } from './navigation';
import { fragmentShader, vertexShader } from './shader';

export type DiskMode = 'mirrors' | 'tiling';

const GEOMETRY = { spherical: 0, euclidean: 1, hyperbolic: 2 };
/** Disk radius as a fraction of the smaller side of the free area. */
const FIT = 0.46;

const prevent = (e: Event) => e.preventDefault();

/** A rank-3 reflection group drawn per pixel, navigated by isometries. */
export class DiskRenderer {
  private readonly stage: Stage;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      uGeometry: { value: 2 },
      uCov: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uVec: { value: [new Vector3(), new Vector3(), new Vector3()] },
      uView: { value: new Matrix3() },
      uParity: { value: 0 },
      uCentre: { value: new Vector2() },
      uScale: { value: 1 },
      uDpr: { value: 1 },
      uInradius: { value: 0.3 },
      uMode: { value: 0 },
      uWall: { value: [new Color(), new Color(), new Color()] },
      uFace: { value: [new Vector4(), new Vector4(), new Vector4()] },
      uRay: { value: [new Vector2(), new Vector2(), new Vector2()] },
      uSectorA: { value: [new Vector2(), new Vector2(), new Vector2()] },
      uSectorB: { value: [new Vector2(), new Vector2(), new Vector2()] },
    },
  });
  private nav: Navigation | null = null;
  /** Zoom (1 = fitted) and pan of the disk centre from the centre of the free area, CSS pixels. */
  private zoom = 1;
  private pan = { x: 0, y: 0 };
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private velocity = { x: 0, y: 0, t: 0 };
  private inertia: { x: number; y: number; vx: number; vy: number; t: number } | null = null;
  private rotating = false;

  constructor(host: HTMLElement) {
    this.stage = new Stage(host, () => this.draw());
    const quad = new BufferGeometry();
    quad.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
    );
    this.scene.add(new Mesh(quad, this.material));
    const canvas = this.stage.canvas;
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    canvas.addEventListener('dblclick', this.reset);
    canvas.addEventListener('contextmenu', prevent);
  }

  /** Show a group, from its fundamental chamber at the centre. */
  show(data: DiskScene): void {
    this.nav = new Navigation(data);
    this.resetView();
    const u = this.material.uniforms;
    u.uGeometry.value = GEOMETRY[data.geometry];
    for (let i = 0; i < 3; i++) {
      u.uCov.value[i].fromArray(data.covectors, 3 * i);
      u.uVec.value[i].fromArray(data.vectors, 3 * i);
      u.uWall.value[i].set(orbitColour(data.orbits[i]));
    }
    const s = data.covectors[0];
    u.uInradius.value =
      data.geometry === 'hyperbolic'
        ? Math.asinh(s)
        : data.geometry === 'spherical'
          ? Math.asin(Math.min(s, 1))
          : s;
    this.setTiling(data);
    this.stage.invalidate();
  }

  setMode(mode: DiskMode): void {
    this.material.uniforms.uMode.value = mode === 'mirrors' ? 0 : 1;
    this.stage.invalidate();
  }

  reset = (): void => {
    this.resetView();
    this.stage.invalidate();
  };

  dispose(): void {
    const canvas = this.stage.canvas;
    canvas.removeEventListener('pointerdown', this.down);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerup', this.up);
    canvas.removeEventListener('pointercancel', this.up);
    canvas.removeEventListener('wheel', this.wheel);
    canvas.removeEventListener('dblclick', this.reset);
    canvas.removeEventListener('contextmenu', prevent);
    this.material.dispose();
    this.stage.dispose();
  }

  private resetView(): void {
    this.nav?.reset();
    this.zoom = 1;
    this.pan = { x: 0, y: 0 };
    this.inertia = null;
  }

  /** Rays from the incentre to the walls, and the angular sector of each vertex between them. */
  private setTiling(data: DiskScene): void {
    const u = this.material.uniforms;
    const rays = [0, 1, 2].map((i) => {
      const [cy, cz] = [data.covectors[3 * i + 1], data.covectors[3 * i + 2]];
      const n = Math.hypot(cy, cz) || 1;
      return [-cy / n, -cz / n];
    });
    const angle = rays.map(([a, b]) => Math.atan2(b, a));
    const ccw = (from: number, to: number) =>
      (((angle[to] - angle[from]) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    for (let k = 0; k < 3; k++) {
      const [i, j] = [0, 1, 2].filter((x) => x !== k);
      // The sector of vertex k is bounded by the rays to the two walls through it.
      const [a, b] = ccw(i, j) < ccw(i, k) ? [i, j] : [j, i];
      u.uRay.value[k].fromArray(rays[k]);
      u.uSectorA.value[k].fromArray(rays[a]);
      u.uSectorB.value[k].fromArray(rays[b]);
      const m = data.m[k];
      const second = data.m.slice(0, k).includes(m) ? 1 : 0;
      const c = new Color(m ? FACE_COLOURS[m][second] : '#000000');
      u.uFace.value[k].set(c.r, c.g, c.b, m ? 1 : 0);
    }
  }

  /** Disk coordinates of a CSS pixel position. */
  private toDisk(x: number, y: number): [number, number] {
    const { cx, cy, scale } = this.frame();
    return [(x - cx) / scale, -(y - cy) / scale];
  }

  /** Centre and radius of the unit disk on screen, in CSS pixels. */
  private frame() {
    const { width, height, inset } = this.stage;
    const free = width - inset;
    const scale = FIT * Math.min(free, height) * this.zoom;
    return { cx: free / 2 + this.pan.x, cy: height / 2 + this.pan.y, scale };
  }

  private draw(): boolean {
    if (!this.nav) return false;
    const animating = this.stepInertia();
    const u = this.material.uniforms;
    const dpr = this.stage.pixelRatio;
    const { cx, cy, scale } = this.frame();
    u.uCentre.value.set(cx * dpr, (this.stage.height - cy) * dpr);
    u.uScale.value = scale * dpr;
    u.uDpr.value = dpr;
    const v = this.nav.view;
    u.uView.value.set(
      v[0][0],
      v[0][1],
      v[0][2],
      v[1][0],
      v[1][1],
      v[1][2],
      v[2][0],
      v[2][1],
      v[2][2],
    );
    u.uParity.value = this.nav.parity;
    this.stage.renderer.render(this.scene, this.camera);
    return animating;
  }

  private stepInertia(): boolean {
    const s = this.inertia;
    if (!s || !this.nav) return false;
    const now = performance.now();
    const dt = Math.min(now - s.t, 50);
    s.t = now;
    const [nx, ny] = [s.x + s.vx * dt, s.y + s.vy * dt];
    this.nav.drag(this.toDisk(s.x, s.y), this.toDisk(nx, ny));
    const decay = Math.exp(-dt / 320);
    [s.vx, s.vy] = [s.vx * decay, s.vy * decay];
    if (Math.hypot(s.vx, s.vy) < 0.01) this.inertia = null;
    return this.inertia !== null;
  }

  private local(e: PointerEvent | WheelEvent) {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private down = (e: PointerEvent): void => {
    this.stage.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, this.local(e));
    this.rotating = e.shiftKey || e.button === 2;
    this.inertia = null;
    this.velocity = { x: 0, y: 0, t: performance.now() };
  };

  private move = (e: PointerEvent): void => {
    const last = this.pointers.get(e.pointerId);
    if (!last || !this.nav) return;
    const p = this.local(e);
    if (this.pointers.size === 2) {
      // Pinch: zoom about the midpoint of the two fingers.
      const other = [...this.pointers.entries()].find(([id]) => id !== e.pointerId)![1];
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(p.x - other.x, p.y - other.y);
      this.zoomAt((p.x + other.x) / 2, (p.y + other.y) / 2, after / Math.max(before, 1));
    } else if (this.rotating) {
      const { cx, cy } = this.frame();
      this.nav.rotate(Math.atan2(cy - p.y, p.x - cx) - Math.atan2(cy - last.y, last.x - cx));
    } else {
      this.nav.drag(this.toDisk(last.x, last.y), this.toDisk(p.x, p.y));
      const now = performance.now();
      const dt = Math.max(now - this.velocity.t, 1);
      const k = Math.min(dt / 60, 1); // smooth the velocity over the last ~60 ms
      this.velocity = {
        x: (1 - k) * this.velocity.x + (k * (p.x - last.x)) / dt,
        y: (1 - k) * this.velocity.y + (k * (p.y - last.y)) / dt,
        t: now,
      };
    }
    this.pointers.set(e.pointerId, p);
    this.stage.invalidate();
  };

  private up = (e: PointerEvent): void => {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    const fresh = performance.now() - this.velocity.t < 80;
    if (
      p &&
      !this.rotating &&
      this.pointers.size === 0 &&
      fresh &&
      Math.hypot(this.velocity.x, this.velocity.y) > 0.05
    ) {
      this.inertia = { ...p, vx: this.velocity.x, vy: this.velocity.y, t: performance.now() };
      this.stage.invalidate();
    }
  };

  private wheel = (e: WheelEvent): void => {
    e.preventDefault();
    const p = this.local(e);
    this.zoomAt(p.x, p.y, Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)));
  };

  private zoomAt(x: number, y: number, factor: number): void {
    const zoom = Math.min(Math.max(this.zoom * factor, 0.4), 400);
    const f = zoom / this.zoom;
    const { cx, cy } = this.frame();
    // Keep the point under the cursor fixed.
    this.pan.x += (x - cx) * (1 - f);
    this.pan.y += (y - cy) * (1 - f);
    this.zoom = zoom;
    this.stage.invalidate();
  }
}
