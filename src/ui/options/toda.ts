/** Options of the view 'Toda waves'. */
export interface TodaOptions {
  /** Which way a drop pushes the field: round the Coxeter plane, along a root, or a particle. */
  drop: 'wheel' | 'root' | 'mass';
  /** The root or the particle. */
  which: number;
  /** Units of time to a second, in per cent. */
  speed: number;
  play: boolean;
}

export const TODA: TodaOptions = {
  drop: 'wheel',
  which: 0,
  speed: 100,
  play: true,
};

/** Admissible values of the string options. */
export const TODA_CHOICES = {
  drop: ['wheel', 'root', 'mass'],
};

export const SPEED = { min: 20, max: 300, step: 20 };
