/** Options of the view 'Lattice sky'. */
export interface SkyOptions {
  /** The group, as an index into the list. */
  group: number;
  /** The speed against the start, in per cent of that of light. */
  speed: number;
  /** Join the pairs of nearest stars. */
  lines: boolean;
}

export const SKY: SkyOptions = { group: 0, speed: 70, lines: false };

/** There are no string options. */
export const SKY_CHOICES = {};

export const SPEED = { min: 0, max: 99 };
