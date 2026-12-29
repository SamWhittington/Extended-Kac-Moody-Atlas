import type { Vec } from '../../math/forms';

/** A point of the picture, or of the plane it shows, in units of the radius of the disk. */
export type Pair = [number, number];

/**
 * The view of a plane that leans back from the reader, in perspective: a point (X, Y) of it, at a
 * height Z over it, has the depth z = Z cos − Y sin towards the reader and shows at
 * (X, Y cos + Z sin) / (1 − near z), raised so that the disk stays in the middle. The plane looked at
 * from above shows as it is.
 */
export class Tilt {
  readonly cos: number;
  readonly sin: number;
  readonly raised: number;

  constructor(
    readonly degrees = 0,
    /** One over the distance of the eye. */
    readonly near = 0,
  ) {
    const angle = (degrees * Math.PI) / 180;
    [this.cos, this.sin] = [Math.cos(angle), Math.sin(angle)];
    this.raised = (this.cos * near * this.sin) / this.narrowing;
  }

  /** The disk is as high as one of radius cos / narrowing, and as wide as 1 / √narrowing. */
  get narrowing(): number {
    return 1 - (this.near * this.sin) ** 2;
  }

  /** The point of the plane that shows at p. */
  unproject([px, py]: Pair): Pair {
    const { cos, sin, near } = this;
    const y = py - this.raised;
    const Y = y / (cos - y * near * sin);
    return [px * (1 + near * Y * sin), Y];
  }

  /** Where the point (X, Y, Z) shows. */
  project([X, Y, Z]: Vec): Pair {
    const { cos, sin, near } = this;
    const w = 1 - near * (Z * cos - Y * sin);
    return [X / w, (Y * cos + Z * sin) / w + this.raised];
  }

  /** The direction from the eye through the point (X, Y, Z). */
  ray([X, Y, Z]: Vec): Vec {
    const { cos, sin, near } = this;
    const way = [near * X, sin + near * Y, near * Z - cos];
    return way.map((c) => c / Math.hypot(...way));
  }
}
