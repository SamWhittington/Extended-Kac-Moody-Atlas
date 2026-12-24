/** Options of the view 'Cluster fans'. */
export interface ClusterOptions {
  /** The slice of three roots (index into the list). */
  group: number;
  /** The orientation of its diagram, as in FanQuery.orientation. */
  orientation: number;
  /** The cluster picked out (index into the cones of the fan). */
  seed: number;
  /** From the pole of the sphere, or from outside it. */
  from: 'inside' | 'outside';
  /** Clusters within this many mutations of the first; MAX_STEPS for all. */
  steps: number;
  /** Draw the boundary of the Tits cone. */
  tits: boolean;
  /** Draw the fan growing from its first cone. */
  grow: boolean;
}

export const MAX_STEPS = 40;

export const CLUSTER: ClusterOptions = {
  group: 0,
  orientation: 0,
  seed: 0,
  from: 'inside',
  steps: MAX_STEPS,
  tits: false,
  grow: false,
};

/** Admissible values of the string options. */
export const CLUSTER_CHOICES = { from: ['inside', 'outside'] };
