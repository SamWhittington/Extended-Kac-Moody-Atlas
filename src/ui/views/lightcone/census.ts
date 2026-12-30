import type { RootCone } from '../../../engine/api';

export interface Census {
  real: number;
  null: number;
  imaginary: number;
  /** The smallest and largest multiplicities of the imaginary roots; 1 when there are none. */
  least: number;
  largest: number;
  /** The three roots of the slice stand equally high: t counts the sum of the coefficients. */
  even: boolean;
}

/** The positive roots drawn at a height, by kind. */
export function census(cone: RootCone, height: number): Census {
  const top = cone.step * (height + 0.02);
  // The roots of the slice come first.
  const even = [1, 2].every(
    (k) => Math.abs(cone.points[3 * k] - cone.points[0]) < 1e-5 * cone.step,
  );
  const out: Census = { real: 0, null: 0, imaginary: 0, least: Infinity, largest: 1, even };
  for (let r = 0; r < cone.count; r++) {
    if (cone.geometry !== 'spherical' && cone.points[3 * r] > top) continue;
    if (cone.norms[r] > 0) out.real++;
    else if (cone.norms[r] === 0) out.null++;
    else {
      out.imaginary++;
      out.least = Math.min(out.least, cone.mult[r]);
      out.largest = Math.max(out.largest, cone.mult[r]);
    }
  }
  if (!out.imaginary) out.least = 1;
  return out;
}

const MIN_HEIGHT = 3;
/** The cone is drawn this tall at first, in the units of the form; a cylinder this much. */
const TALL = 7.6;
const TALL_CYLINDER = 2.6;

export function heightRange(cone: RootCone): [number, number] {
  return [MIN_HEIGHT, Math.max(MIN_HEIGHT, Math.floor(cone.complete + 1e-9))];
}

/** A height at which the waist of the cone and its opening both show. */
export function defaultHeight(cone: RootCone): number {
  const tall = cone.geometry === 'euclidean' ? TALL_CYLINDER : TALL;
  const [lo, hi] = heightRange(cone);
  return Math.min(Math.max(Math.round(tall / cone.step), lo + 3), hi);
}
