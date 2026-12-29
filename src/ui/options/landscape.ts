/** Options of the view 'Potential landscape'. */
export interface LandscapeOptions {
  /** The triangle group whose roots are summed over (index into the list of slices). */
  group: number;
  /** The couplings of its orbits of roots, in hundredths. */
  g1: number;
  g2: number;
  g3: number;
  /** How far the disk leans back, in degrees. */
  tilt: number;
}

export const LANDSCAPE: LandscapeOptions = { group: 0, g1: 100, g2: 100, g3: 100, tilt: 44 };

/** There are no string options. */
export const LANDSCAPE_CHOICES = {};
