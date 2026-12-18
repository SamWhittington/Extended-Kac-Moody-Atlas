import type { DiskScene } from '../../engine/api';
import {
  apply,
  identity,
  mul,
  orthonormalise,
  rotation,
  transvection,
  translation,
  type Mat,
  type Vec,
} from '../../math/forms';

const ETA = { spherical: [1, 1, 1], euclidean: [1, 1, 1], hyperbolic: [-1, 1, 1] };

/**
 * The view of a rank-3 group: a matrix taking view coordinates (where the screen centre is
 * e_0) to model coordinates, and the parity of the group element absorbed into it.
 *
 * Dragging composes isometries; after each move the view is renormalised by an element g of the
 * group (x ↦ g x leaves the picture unchanged up to parity), so that the screen centre stays in
 * the fundamental chamber and the matrix stays bounded however far one travels.
 */
export class Navigation {
  view: Mat = identity(3);
  parity = 0;
  /** The view without renormalisation, for geometry that is not invariant under the group. */
  absolute: Mat = identity(3);
  private readonly reflections: Mat[];
  private readonly cov: Vec[];

  constructor(private readonly scene: DiskScene) {
    const at = (a: Float64Array, i: number) => Array.from(a.subarray(3 * i, 3 * i + 3));
    this.cov = [0, 1, 2].map((i) => at(scene.covectors, i));
    this.reflections = [0, 1, 2].map((i) => {
      const v = at(scene.vectors, i);
      const c = this.cov[i];
      return v.map((vi, a) => c.map((cb, b) => (a === b ? 1 : 0) - 2 * vi * cb));
    });
  }

  /** The model-space point (view coordinates) shown at disk coordinate z. */
  lift(z: [number, number]): Vec {
    const r2 = z[0] ** 2 + z[1] ** 2;
    switch (this.scene.geometry) {
      case 'hyperbolic': {
        const k = Math.min(1, 0.995 / Math.sqrt(r2 || 1));
        const [a, b] = [z[0] * k, z[1] * k];
        const s = a * a + b * b;
        return [(1 + s) / (1 - s), (2 * a) / (1 - s), (2 * b) / (1 - s)];
      }
      case 'spherical': {
        const k = Math.min(1, 0.999 / Math.sqrt(r2 || 1));
        const [a, b] = [z[0] * k, z[1] * k];
        return [Math.sqrt(1 - a * a - b * b), a, b];
      }
      case 'euclidean':
        return [1, z[0], z[1]];
    }
  }

  /** Move the picture so that what was shown at `from` is shown at `to`. */
  drag(from: [number, number], to: [number, number]): void {
    const [a, b] = [this.lift(from), this.lift(to)];
    const back =
      this.scene.geometry === 'euclidean'
        ? translation([a[1] - b[1], a[2] - b[2]])
        : transvection(ETA[this.scene.geometry], b, a);
    this.view = mul(this.view, back);
    this.absolute = mul(this.absolute, back);
    this.renormalise();
  }

  /** Rotate the picture about the screen centre by `angle` (counter-clockwise). */
  rotate(angle: number): void {
    this.view = mul(this.view, rotation(3, -angle));
    this.absolute = mul(this.absolute, rotation(3, -angle));
    this.renormalise();
  }

  reset(): void {
    this.view = identity(3);
    this.absolute = identity(3);
    this.parity = 0;
  }

  private renormalise(): void {
    const centre = apply(this.view, [1, 0, 0]);
    let g = identity(3);
    for (let n = 0; n < 1000; n++) {
      const values = this.cov.map((c) => c[0] * centre[0] + c[1] * centre[1] + c[2] * centre[2]);
      const i = values.indexOf(Math.min(...values));
      if (values[i] >= 0) break;
      const R = this.reflections[i];
      centre.splice(0, 3, ...apply(R, centre));
      g = mul(R, g);
      this.parity ^= 1;
    }
    this.view = mul(g, this.view);
    if (this.scene.geometry !== 'euclidean') {
      this.view = orthonormalise(this.view, ETA[this.scene.geometry]);
      this.absolute = orthonormalise(this.absolute, ETA[this.scene.geometry]);
    }
  }
}
