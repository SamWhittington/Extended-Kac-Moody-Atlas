import type { RootScene } from '../../engine/api';
import { baseSize } from './colours';
import { edgeOpacity } from './exposure';

/**
 * A level of the growth takes this long: the simple roots, then each reflection depth that adds
 * to the picture. A depth whose roots all lie on orbits already drawn is passed over.
 */
export const LEVEL_MS = 1100;
/** How long an edge takes to reach from one root to the other, in levels. */
const REACH = 0.3;
/** The view widens for the next level over the last part of the one before, from here on. */
const WIDEN_FROM = 0.5;
/** Size and exposure are worked out this many times a level, and run evenly between. */
const PER_LEVEL = 4;

const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * A picture of Coxeter orbits growing from the simple roots (RootScene.birth): what is drawn of
 * it at each time, counted in levels (`birth`, which is RootScene.birth without the depths that
 * add nothing).
 *
 * An edge starts from the older of its roots when the younger is born and reaches across to it.
 * While the picture is small it fills the view, magnified, with larger roots and stronger edges,
 * as the picture of that much alone would be drawn; all three run smoothly to those of the whole.
 */
export class Growth {
  /** The time from which the picture is whole. */
  readonly end: number;
  /** The edges in the order they are born, each from its older root to its younger. */
  readonly edges: Uint32Array;
  readonly weights: Float32Array;
  /** The ends of the edges as drawn now: 2 × 3 for each. */
  readonly ends: Float32Array;
  /** When each root is born. */
  readonly birth: Float32Array;
  private readonly born: Float32Array;
  /** Edges before this one are drawn whole. */
  private whole = 0;
  /** The furthest root from the centre within each level, and within those before it. */
  private readonly radius: number[] = [];
  private readonly sizes: number[] = [];
  private readonly opacities: number[] = [];

  constructor(private readonly scene: RootScene) {
    const { positions: X, count } = scene;
    const depths = [...new Set(Array.from(scene.birth, Math.floor))].sort((a, b) => a - b);
    const birth = (this.birth = scene.birth.map((t) => depths.indexOf(Math.floor(t)) + (t % 1)));
    const pairs = scene.edges.length / 2;
    const bornAt = (e: number) =>
      Math.max(birth[scene.edges[2 * e]], birth[scene.edges[2 * e + 1]]);
    const order = Uint32Array.from({ length: pairs }, (_, e) => e).sort(
      (a, b) => bornAt(a) - bornAt(b),
    );
    this.edges = new Uint32Array(2 * pairs);
    this.born = new Float32Array(pairs);
    this.weights = new Float32Array(scene.edgeWeights.length ? pairs : 0);
    this.ends = new Float32Array(6 * pairs);
    order.forEach((e, k) => {
      let [u, v] = [scene.edges[2 * e], scene.edges[2 * e + 1]];
      if (birth[u] > birth[v]) [u, v] = [v, u];
      this.edges.set([u, v], 2 * k);
      this.born[k] = birth[v];
      if (this.weights.length) this.weights[k] = scene.edgeWeights[e];
      // Nothing of it yet: both ends at the older root.
      for (const end of [0, 3]) this.ends.set(X.subarray(3 * u, 3 * u + 3), 6 * k + end);
    });

    let levels = 0;
    for (let v = 0; v < count; v++) {
      const level = Math.floor(birth[v]);
      levels = Math.max(levels, level + 1);
      this.radius[level] = Math.max(this.radius[level] ?? 0, Math.hypot(X[3 * v], X[3 * v + 1]));
    }
    for (let l = 0; l < levels; l++)
      this.radius[l] = Math.max(this.radius[l] ?? 0, this.radius[l - 1] ?? 1e-9);
    this.end = levels + REACH;

    // The roots and edges there are at each sample, for their size and exposure then.
    const births = Float32Array.from(birth).sort();
    const whole = baseSize(count);
    let [roots, edges] = [0, 0];
    for (let k = 0; k <= Math.ceil(this.end * PER_LEVEL); k++) {
      const t = k / PER_LEVEL;
      while (roots < count && births[roots] <= t) roots++;
      while (edges < pairs && this.born[edges] <= t) edges++;
      this.sizes.push(baseSize(roots) / whole);
      this.opacities.push(
        Math.log(edgeOpacity(X, this.edges, this.weights, edges, this.magnification(t))),
      );
    }
  }

  /** How much the picture is magnified at time t, to fill the view the whole picture fills. */
  magnification(t: number): number {
    const level = Math.min(Math.max(Math.floor(t), 0), this.radius.length - 1);
    const next = Math.min(level + 1, this.radius.length - 1);
    const by = ease(Math.min(1, Math.max(0, (t - level - WIDEN_FROM) / (1 - WIDEN_FROM))));
    const shown = this.radius[level] + by * (this.radius[next] - this.radius[level]);
    return this.radius[this.radius.length - 1] / shown;
  }

  /** The size of the roots at time t, as a share of their size in the whole picture. */
  size(t: number): number {
    return sample(this.sizes, t * PER_LEVEL);
  }

  /** The opacity of the edges at time t. */
  opacity(t: number): number {
    return Math.exp(sample(this.opacities, t * PER_LEVEL));
  }

  /** Bring `ends` to time t, which does not run backwards. */
  advance(t: number): void {
    const X = this.scene.positions;
    const n = this.born.length;
    const draw = (k: number, share: number) => {
      const [a, b] = [3 * this.edges[2 * k], 3 * this.edges[2 * k + 1]];
      for (let i = 0; i < 3; i++)
        this.ends[6 * k + 3 + i] = share < 1 ? X[a + i] + share * (X[b + i] - X[a + i]) : X[b + i];
    };
    while (this.whole < n && this.born[this.whole] + REACH <= t) draw(this.whole++, 1);
    for (let k = this.whole; k < n && this.born[k] < t; k++)
      draw(k, ease((t - this.born[k]) / REACH));
  }
}

/** The value at x of samples at 0, 1, 2, …, running evenly between them. */
function sample(values: number[], x: number): number {
  const at = Math.min(Math.max(x, 0), values.length - 1);
  const k = Math.min(Math.floor(at), values.length - 2);
  return k < 0 ? values[0] : values[k] + (at - k) * (values[k + 1] - values[k]);
}
