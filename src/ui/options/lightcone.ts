/** Options of the view 'The light cone'. */
export interface LightconeOptions {
  /** The slice of three roots (index into the list). */
  group: number;
  /** Roots are drawn up to this height; 0 for one that suits the slice. */
  height: number;
  /** What dragging does: turn the camera, or boost the roots. */
  drag: 'turn' | 'boost';
  /** From the space of the roots (0) to the disk (100). */
  flat: number;
}

export const LIGHTCONE: LightconeOptions = {
  group: 0,
  height: 0,
  drag: 'turn',
  flat: 0,
};

/** Admissible values of the string options. */
export const LIGHTCONE_CHOICES = { drag: ['turn', 'boost'] };
