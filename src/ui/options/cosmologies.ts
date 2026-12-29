/** Options of the view 'Knotted cosmologies'. */
export interface CosmologiesOptions {
  /** The lengths of the eras, a digit each: 12 for 1, 2, 1, 2, … */
  eras: number;
  /** How many of the shortest trajectories are drawn as threads. */
  others: number;
  /** Speed of the bead, in per cent. */
  speed: number;
}

export const COSMOLOGIES: CosmologiesOptions = { eras: 3112, others: 8, speed: 100 };

/** At most so many eras. */
export const MOST_ERAS = 8;

/** The eras as a list; a digit 0 is no era. */
export function erasOf({ eras }: CosmologiesOptions): number[] {
  const digits = [...String(eras)].map(Number).filter((a) => a > 0);
  return digits.length ? digits.slice(0, MOST_ERAS) : [1];
}
