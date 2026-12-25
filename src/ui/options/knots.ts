import type { KnotColouring } from '../../render/knots/palette';

/** Options of the view 'Coxeter knots'. */
export interface KnotsOptions {
  /** The two parts of the space shown, counted from 1, as 100 i + j; 0 for the algebra's own. */
  pair: number;
  colour: KnotColouring;
  /** Draw the surfaces that carry the curves. */
  glass: boolean;
  /** Speed of the lights, in per cent. */
  speed: number;
}

export const KNOTS: KnotsOptions = {
  pair: 0,
  colour: 'torus',
  glass: true,
  speed: 100,
};

/** Admissible values of the string options. */
export const KNOTS_CHOICES = { colour: ['torus', 'orbit', 'length'] };
