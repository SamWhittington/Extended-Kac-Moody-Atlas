/** Options of the view 'Stained glass'. */
export interface GlassOptions {
  /** The triangle group (index into the list of slices). */
  group: number;
  /** What a colour stands for: a state, a cone type, or a region between small mirrors. */
  colour: 'state' | 'cone' | 'region';
  /** The state, or the cone type, whose panes are lit, counted from 1; 0 for none. */
  lit: number;
  /** Show the automaton as a graph. */
  graph: boolean;
}

export const GLASS: GlassOptions = {
  group: 0,
  colour: 'state',
  lit: 0,
  graph: true,
};

/** Admissible values of the string options. */
export const GLASS_CHOICES = {
  colour: ['state', 'cone', 'region'],
};
