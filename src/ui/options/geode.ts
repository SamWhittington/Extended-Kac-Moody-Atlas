/** Options of the view 'The geode'. */
export interface GeodeOptions {
  /** The group, as an index into the list. */
  group: number;
  /** What the colours tell apart: the cells, the chambers, or their distance from the centre. */
  colour: 'cells' | 'chambers' | 'depth';
  cut: 'whole' | 'half' | 'corner';
  /** How far the cut goes, in per cent: at 50 it passes through the centre. */
  through: number;
  /** The radius of the ball, in per cent of the largest. */
  radius: number;
  /** Show the mirrors of the group. */
  mirrors: boolean;
  /** Layer the cells like agate. */
  bands: boolean;
}

export const GEODE: GeodeOptions = {
  group: 0,
  colour: 'cells',
  cut: 'corner',
  through: 50,
  radius: 70,
  mirrors: true,
  bands: true,
};

/** Admissible values of the string options. */
export const GEODE_CHOICES = {
  colour: ['cells', 'chambers', 'depth'],
  cut: ['whole', 'half', 'corner'],
};
