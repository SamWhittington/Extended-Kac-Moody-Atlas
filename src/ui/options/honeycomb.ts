/** Options of the view 'Inside the honeycomb'. */
export interface HoneycombOptions {
  group: number;
  /** The ringed nodes of the Coxeter diagram, bit i for node i; 0 for the group's own choice. */
  ring: number;
  /** Draw the axes of highest symmetry through the faces. */
  axes: boolean;
  /** Thickness of the beams, in per cent of that set for the honeycomb. */
  beams: number;
  /** Fly along the axis of the Coxeter element. */
  ride: boolean;
  /** Speed of flight, in per cent. */
  speed: number;
}

export const HONEYCOMB: HoneycombOptions = {
  group: 0,
  ring: 0,
  axes: true,
  beams: 100,
  ride: false,
  speed: 100,
};

/** Admissible values of the string options. */
export const HONEYCOMB_CHOICES = {};
