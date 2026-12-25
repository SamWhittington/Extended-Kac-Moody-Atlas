import { identity, mul, orthonormalise, type Mat, type Vec } from '../../math/forms';

const EUCLIDEAN = [1, 1, 1, 1];

/** The rotation in the plane of two orthonormal vectors that turns a towards b. */
export function planeTurn(a: Vec, b: Vec, angle: number): Mat {
  const [c, s] = [Math.cos(angle) - 1, Math.sin(angle)];
  return identity(a.length).map((row, i) =>
    row.map((x, j) => x + c * (a[i] * a[j] + b[i] * b[j]) + s * (b[i] * a[j] - a[i] * b[j])),
  );
}

/**
 * How the 3-sphere is turned before it is unrolled into a ball. A turn moves the centre of the
 * ball in a direction of space, and what was there flows outwards, round and back in from the
 * other side.
 */
export class Turning {
  matrix: Mat = identity(4);
  private home: Mat = identity(4);

  setHome(home: Mat): void {
    this.home = home;
    this.reset();
  }

  reset(): void {
    this.matrix = this.home;
  }

  /** Move what is at the centre of the ball by the vector d, in radians. */
  move = (d: Vec): void => {
    const angle = Math.hypot(...d);
    if (angle < 1e-9) return;
    // The centre is -e4.
    const turn = planeTurn([0, 0, 0, -1], [...d.map((x) => x / angle), 0], angle);
    this.matrix = orthonormalise(mul(turn, this.matrix), EUCLIDEAN);
  };
}
