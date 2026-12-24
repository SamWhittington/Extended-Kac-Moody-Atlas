/** Options of the view 'Marble packings'. */
export interface MarblesOptions {
  group: number;
  /** For the packing of an orbit: which kind of ball is the outer shell. */
  shell: number;
  /** How far the corner of the ball is cut open, in per cent. */
  cut: number;
  /** Engrave the mirrors that carry each marble to itself. */
  engraved: boolean;
  colour: 'size' | 'kind';
  /** For a lattice: where the space that cuts it stands, in per cent of its period. */
  slice: number;
}

export const MARBLES: MarblesOptions = {
  group: 0,
  shell: 0,
  cut: 50,
  engraved: true,
  colour: 'size',
  slice: 0,
};

/** Admissible values of the string options. */
export const MARBLES_CHOICES = {
  colour: ['size', 'kind'],
};
