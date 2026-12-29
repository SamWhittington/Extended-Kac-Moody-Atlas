/** Options of the view 'Complex time'. */
export interface TimeOptions {
  /** The number of the starting data, the seed of the engine. */
  start: number;
  /** The starting velocities, in per cent. */
  speed: number;
}

export const TIME: TimeOptions = { start: 0, speed: 100 };

/** There are no string options. */
export const TIME_CHOICES = {};

export const MAX_START = 9999;
export const START_SPEED = { min: 0, max: 300, step: 5 };
