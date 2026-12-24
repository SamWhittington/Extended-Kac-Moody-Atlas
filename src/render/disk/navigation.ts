import type { DiskScene, Geometry } from '../../engine/api';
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

/** The isometry that moves e_0 to a point x along the line between them. */
export function fromCentre(geometry: Geometry, x: Vec): Mat {
  return geometry === 'euclidean'
    ? translation([x[1], x[2]])
    : transvection(ETA[geometry], [1, 0, 0], x);
}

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
  /**
   * The chamber hC at the centre of the screen: a reduced word for h, and its matrix. The view is
   * h⁻¹ · absolute. The word stays exact however far one travels.
   */
  path: number[] = [];
  chamber: Mat = identity(3);
  /** The view without renormalisation, for geometry that is not invariant under the group. */
  absolute: Mat = identity(3);
  private readonly reflections: Mat[];
  private readonly cov: Vec[];

  /** `centre`: the point of the chamber at the centre of the screen at first (default e_0). */
  constructor(
    private readonly scene: DiskScene,
    private readonly centre: Vec = [1, 0, 0],
  ) {
    const at = (a: Float64Array, i: number) => Array.from(a.subarray(3 * i, 3 * i + 3));
    this.cov = [0, 1, 2].map((i) => at(scene.covectors, i));
    this.reflections = [0, 1, 2].map((i) => {
      const v = at(scene.vectors, i);
      const c = this.cov[i];
      return v.map((vi, a) => c.map((cb, b) => (a === b ? 1 : 0) - 2 * vi * cb));
    });
    this.reset();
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
    this.view = fromCentre(this.scene.geometry, this.centre);
    this.absolute = this.view;
    this.path = [];
    this.chamber = identity(3);
    this.parity = 0;
  }

  /**
   * The point shown at z carried into the chamber by the group, the matrix that does so to
   * vectors in view coordinates, and a reduced word for the chamber the point lies in.
   */
  locate(z: [number, number]): { x: Vec; into: Mat; word: number[] } {
    let into = this.view;
    let x = apply(into, this.lift(z));
    const word = [...this.path];
    for (let n = 0; n < 1000; n++) {
      const i = this.beyond(x);
      if (i < 0) break;
      x = apply(this.reflections[i], x);
      into = mul(this.reflections[i], into);
      this.follow(word, i);
    }
    return { x, into, word };
  }

  /** The wall that a point lies furthest beyond, or −1 in the chamber. */
  private beyond(x: Vec): number {
    const values = this.cov.map((c) => c[0] * x[0] + c[1] * x[1] + c[2] * x[2]);
    const i = values.indexOf(Math.min(...values));
    return values[i] < 0 ? i : -1;
  }

  /**
   * Multiply a reduced word for w by the generator s, keeping it reduced. The root γ = α_s is
   * carried back through the letters t_n, t_{n−1}, …: where it becomes α_{t_j}, the product
   * w s is the word without t_j (the exchange condition); if it never does, it is longer.
   */
  private follow(word: number[], s: number): void {
    const at = (a: Float64Array, i: number) => Array.from(a.subarray(3 * i, 3 * i + 3));
    let root = at(this.scene.vectors, s);
    for (let j = word.length - 1; j >= 0; j--) {
      const t = word[j];
      const wall = at(this.scene.vectors, t);
      if (root.every((x, a) => Math.abs(x - wall[a]) < 1e-6)) {
        word.splice(j, 1);
        return;
      }
      const c = this.cov[t];
      const h = 2 * (c[0] * root[0] + c[1] * root[1] + c[2] * root[2]);
      root = root.map((x, a) => x - h * wall[a]);
      // Far beyond any wall, it does not come back.
      if (Math.hypot(...root) > 1e7) break;
    }
    word.push(s);
  }

  private renormalise(): void {
    let centre = apply(this.view, [1, 0, 0]);
    for (let n = 0; n < 1000; n++) {
      const i = this.beyond(centre);
      if (i < 0) break;
      const R = this.reflections[i];
      centre = apply(R, centre);
      this.view = mul(R, this.view);
      this.chamber = mul(this.chamber, R);
      this.follow(this.path, i);
      this.parity ^= 1;
    }
    if (this.scene.geometry !== 'euclidean') {
      this.view = orthonormalise(this.view, ETA[this.scene.geometry]);
      this.absolute = orthonormalise(this.absolute, ETA[this.scene.geometry]);
    }
  }
}
