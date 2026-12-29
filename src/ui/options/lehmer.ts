/** Options of the view 'Lehmer’s map'. */
export interface LehmerOptions {
  /** Where ink was dropped, as in inkAt; 0 for none. */
  ink: number;
  /** The plane it was dropped in, for a map that leads from plane to plane. */
  plane: number;
  /** Steps of the map since then. */
  steps: number;
  run: 'forwards' | 'backwards';
  /** Write the names of the points. */
  names: boolean;
  /** Draw the cubic through the points. */
  cubic: boolean;
}

export const LEHMER: LehmerOptions = {
  ink: 0,
  plane: 0,
  steps: 0,
  run: 'forwards',
  names: false,
  cubic: false,
};

/** Admissible values of the string options. */
export const LEHMER_CHOICES = { run: ['forwards', 'backwards'] };

/** Steps of latitude and longitude, to a degree, in which a point of the globe is written down. */
const FINE = 10;
const ROUND = 360 * FINE;
const RADIANS = Math.PI / 180 / FINE;

/** A point of the globe as a number: 1 + longitude + 3600 · latitude, in tenths of a degree. */
export function inkAt(p: number[]): number {
  // A point and its antipode are the same: take the one in the north.
  const [x, y, z] = p[2] < 0 ? p.map((c) => -c) : p;
  const longitude = Math.round(Math.atan2(y, x) / RADIANS + ROUND) % ROUND;
  return 1 + longitude + ROUND * Math.round(Math.asin(Math.min(z, 1)) / RADIANS);
}

/** The point that a number stands for, or null for 0. */
export function spotOf(ink: number): number[] | null {
  if (!ink) return null;
  const [longitude, latitude] = [(ink - 1) % ROUND, Math.floor((ink - 1) / ROUND)].map(
    (n) => n * RADIANS,
  );
  const across = Math.cos(latitude);
  return [across * Math.cos(longitude), across * Math.sin(longitude), Math.sin(latitude)];
}
