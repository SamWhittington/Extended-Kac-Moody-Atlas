/** Options of the view 'Character sponges'. */
export interface SpongeOptions {
  /** The three simple roots whose torus is drawn, as an index into the list. */
  group: number;
  /** The representation, or the coset of the lattice, as an index into the list. */
  module: number;
  /** Per cent of the torus that is solid. */
  fill: number;
  /** For a theta function, Im τ in hundredths. */
  height: number;
  /** The size of the ball, in per cent of that set for the sponge. */
  scale: number;
  /** Colour the walls by the distance from the centre, or by the values of a second function. */
  colour: 'depth' | 'second';
  /** Draw the rings on the skin, where the function has round values. */
  rings: boolean;
}

export const SPONGE: SpongeOptions = {
  group: 0,
  module: 0,
  fill: 58,
  height: 50,
  scale: 100,
  colour: 'depth',
  rings: true,
};

/** Admissible values of the string options. */
export const SPONGE_CHOICES = {
  colour: ['depth', 'second'],
};

export const FILL = { min: 2, max: 98 };
export const HEIGHT = { min: 25, max: 150 };
export const SCALE = { min: 40, max: 300 };

export const clamped = (x: number, { min, max }: { min: number; max: number }) =>
  Math.min(Math.max(x, min), max);
