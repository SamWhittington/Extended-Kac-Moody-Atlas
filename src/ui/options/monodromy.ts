/** Options of the view 'Monodromy surfaces'. */
export interface MonodromyOptions {
  /** The simple root whose loop glows, counted from 1; 0 for none. */
  loop: number;
  /** Draw the loops of all the simple roots. */
  all: boolean;
  /** Let the surface turn by itself, from the angle given by the next two on. */
  play: boolean;
  /** Turns completed, and the angle since, in degrees. */
  turns: number;
  angle: number;
}

export const MONODROMY: MonodromyOptions = {
  loop: 1,
  all: false,
  play: true,
  turns: 0,
  angle: 0,
};

export const MONODROMY_CHOICES = {};
