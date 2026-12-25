/** Options of the view 'Gold and enamel'. */
export interface EnamelOptions {
  /** Groups of four mirrors, whose limit sets are fractals, or of three. */
  mirrors: 'four' | 'three';
  /** The group, as an index into the list. */
  group: number;
  palette: 'royal' | 'garden' | 'dusk';
  /** Rays engraved in the ground beneath the enamel. */
  engraved: boolean;
}

export const ENAMEL: EnamelOptions = {
  mirrors: 'four',
  group: 0,
  palette: 'royal',
  engraved: true,
};

/** Admissible values of the string options. */
export const ENAMEL_CHOICES = {
  mirrors: ['four', 'three'],
  palette: ['royal', 'garden', 'dusk'],
};
