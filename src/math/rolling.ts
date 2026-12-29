import type { DiskScene } from '../engine/api';
import type { Vec } from './forms';
import { dot, evaluate, fold, onModel, type Potential } from './potential';

const CURVATURE = { hyperbolic: -1, euclidean: 0, spherical: 1 };
/** A step is this part of 1/E: near a mirror the ball turns round in a time of about 1/E. */
const STEP = 0.02;
/** Out here (as x₀) a ball has left through an open end. */
const HORIZON = 400;

/**
 * A particle of unit mass on the model space of a slice, with the Hamiltonian ½|v|² + V. Its place
 * is not folded back into the chamber, so that its path is one curve. The step is that of Störmer and
 * Verlet: half a push by the force, a geodesic, and half a push. All three are symplectic, so
 * that the energy does not drift.
 */
export class Rolling {
  value: number;
  readonly energy: number;
  private force: Vec;

  constructor(
    private readonly disk: DiskScene,
    private readonly potential: Potential,
    public place: Vec,
    public velocity: Vec = [0, 0, 0],
  ) {
    ({ value: this.value, force: this.force } = this.pull());
    this.energy = this.kinetic + this.value;
  }

  get kinetic(): number {
    return this.square(this.velocity) / 2;
  }

  /** Whether it has left through an open end of the chamber. */
  get gone(): boolean {
    return this.disk.geometry === 'hyperbolic' && this.place[0] > HORIZON;
  }

  /** Go on for a time. */
  run(time: number): void {
    const steps = Math.ceil((time * this.energy) / STEP);
    for (let n = 0; n < steps && !this.gone; n++) this.step(time / steps);
  }

  private step(dt: number): void {
    const push = () => (this.velocity = this.velocity.map((v, a) => v + (dt / 2) * this.force[a]));
    push();
    this.glide(dt);
    ({ value: this.value, force: this.force } = this.pull());
    push();
  }

  /** Along the geodesic. */
  private glide(dt: number): void {
    const k = CURVATURE[this.disk.geometry];
    const speed = Math.sqrt(Math.max(this.square(this.velocity), 1e-30));
    const [c, s] =
      k < 0
        ? [Math.cosh(speed * dt), Math.sinh(speed * dt)]
        : k > 0
          ? [Math.cos(speed * dt), Math.sin(speed * dt)]
          : [1, speed * dt];
    const { place, velocity } = this;
    this.place = onModel(
      this.disk.geometry,
      place.map((x, a) => c * x + (s / speed) * velocity[a]),
    );
    this.velocity = velocity.map((v, a) => c * v - k * s * speed * place[a]);
  }

  /** The potential here, and minus its gradient, a tangent vector. */
  private pull(): { value: number; force: Vec } {
    const { x, into } = fold(this.disk, this.place);
    const { value, slope } = evaluate(this.potential, x);
    const back = [0, 1, 2].map((b) => slope.reduce((sum, s, a) => sum + s * into[a][b], 0));
    const k = CURVATURE[this.disk.geometry];
    // The part along x is taken off: only what is tangent moves the ball.
    const along = k * dot(back, this.place);
    const gradient = [k * back[0], back[1], back[2]].map((c, a) => c - along * this.place[a]);
    return { value, force: gradient.map((c) => -c) };
  }

  private square(v: Vec): number {
    return CURVATURE[this.disk.geometry] * v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
  }
}
