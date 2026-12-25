/** Options of the view 'Pearls'. */
export interface PearlsOptions {
  /** The group, as an index into the list. */
  group: number;
  /** The kind of cusp that the picture is seen from. */
  cusp: number;
  /** The size of the pearls in per cent: at 100 they touch. */
  size: number;
  /** How far the near corner is cut open, in per cent. */
  cut: number;
  /** Inlay the mirrors that carry each pearl to itself. */
  engraved: boolean;
  colour: 'size' | 'kind';
}

export const PEARLS: PearlsOptions = {
  group: 0,
  cusp: 0,
  size: 100,
  cut: 60,
  engraved: true,
  colour: 'size',
};

/** Admissible values of the string options. */
export const PEARLS_CHOICES = {
  colour: ['size', 'kind'],
};

export const SIZE = { min: 5, max: 180 };
