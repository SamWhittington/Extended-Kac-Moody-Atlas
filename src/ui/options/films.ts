/** Options of the view 'Soap films'. */
export interface FilmsOptions {
  /** The group, as an index into the list. */
  group: number;
  /** The walls of the chamber whose images carry films, bit i for wall i; 0 for the group's own. */
  walls: number;
  colour: 'light' | 'orbit';
  /** Thickness of the films, in nanometres. */
  thickness: number;
  /** How far films are shown in an endless space, in per cent. */
  reach: number;
}

export const FILMS: FilmsOptions = {
  group: 0,
  walls: 0,
  colour: 'light',
  thickness: 520,
  reach: 100,
};

/** Admissible values of the string options. */
export const FILMS_CHOICES = { colour: ['light', 'orbit'] };
