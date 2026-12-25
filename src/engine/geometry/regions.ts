import { identity } from '../../math/forms';
import type { RootGram } from './gram';

/** More small roots or states than this are not followed. */
const MAX_SMALL = 80;
const MAX_STATES = 6000;

/** Regions of the space of a reflection group: see `markovRegions`. */
export interface Regions {
  /** The first of the walls that a region is on the wrong side of; −1 for the chamber's own. */
  wall: Int8Array;
  /** For s that wall of region i, the regions j with Q_i = ∪ s Q_j, up to the chamber. */
  from: number[][];
  /** The regions that hold limit points. */
  live: number[];
}

/**
 * The mirrors of the small roots of Brink and Howlett divide the space of a reflection group into
 * finitely many regions Q_i, one for each state of their automaton (see geometry/automaton.ts):
 * the state is the set of small roots that are negative there. If w leads to the state j and ws is
 * longer, ws leads to {α_s} ∪ (s j ∩ small). Read for points, a reflection s carries every Q_j
 * in which α_s is positive into the region to which s leads from j. Conversely a point of Q_i is
 * carried by its first wall s to such a Q_j, so that Q_i = ∪ s Q_j over the j from which s leads to i.
 */
export function markovRegions(g: RootGram): Regions | null {
  const n = g.gram.length;
  const cartan = g.gram.map((row, i) => row.map((x) => (2 * x) / g.gram[i][i]));
  const pair = (i: number, c: number[]) => c.reduce((s, x, j) => s + cartan[i][j] * x, 0);
  const up = (i: number, c: number[]) => {
    const a = pair(i, c);
    return c.map((x, j) => (j === i ? x - a : x));
  };
  const small = identity(n).map((coords, i) => ({ coords, norm: g.gram[i][i] }));
  const index = new Map(small.map((r, i) => [r.coords.join(), i]));
  for (const { coords, norm } of small)
    for (let i = 0; i < n; i++) {
      const a = pair(i, coords);
      if (a >= 0 || (a * a * g.gram[i][i]) / norm >= 4 - 1e-9) continue;
      const next = up(i, coords);
      if (index.has(next.join())) continue;
      index.set(next.join(), small.length);
      small.push({ coords: next, norm });
      if (small.length > MAX_SMALL) return null;
    }
  const moved = identity(n).map((_, s) =>
    small.map(({ coords }) => index.get(up(s, coords).join()) ?? -1),
  );

  const states = [new Uint8Array(small.length)];
  const known = new Map([[states[0].join(''), 0]]);
  const leads: number[][] = [];
  for (const state of states) {
    leads.push(
      identity(n).map((_, s) => {
        if (state[s]) return -1;
        const to = new Uint8Array(small.length);
        to[s] = 1;
        state.forEach((on, i) => {
          if (on && moved[s][i] >= 0) to[moved[s][i]] = 1;
        });
        const key = to.join('');
        if (!known.has(key)) {
          known.set(key, states.length);
          states.push(to);
        }
        return known.get(key)!;
      }),
    );
    if (states.length > MAX_STATES) return null;
  }

  const wall = Int8Array.from(states, (state) => state.subarray(0, n).indexOf(1));
  let from: number[][] = states.map(() => []);
  leads.forEach((row, j) =>
    row.forEach((i, s) => {
      if (i >= 0 && wall[i] === s) from[i].push(j);
    }),
  );
  // A region made up of images of regions without limit points, or of the chamber, has none.
  const live = new Set(states.keys());
  live.delete(0);
  for (let before = 0; before !== live.size;) {
    before = live.size;
    for (const i of live) if (!from[i].some((j) => live.has(j))) live.delete(i);
  }
  from = from.map((list, i) => (live.has(i) ? list.filter((j) => live.has(j)) : []));
  return { wall, from, live: [...live] };
}
