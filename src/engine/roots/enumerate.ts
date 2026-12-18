import { VectorTable } from './table';

/**
 * Positive real roots near the simple roots, and the reflection graph on them: β — s_i β.
 * Roots are listed by reflection depth (distance from the set of simple roots), simple roots
 * first in basis order.
 */
export interface RootSet {
  size: number;
  count: number;
  coords: Int32Array;
  depth: Uint16Array;
  orbit: Uint8Array;
  /** Degree in the infinite graph: simple reflections taking the root to another positive root. */
  full: Uint8Array;
  edges: Uint32Array;
  edgeGen: Uint8Array;
  depthReached: number;
  truncated: boolean;
}

export interface Budget {
  depth: number;
  maxRoots: number;
}

const LIMIT = 2 ** 30;

export function positiveRoots(cartan: number[][], orbits: number[], budget: Budget): RootSet {
  const N = cartan.length;
  const table = new VectorTable(N);
  const depth: number[] = [];
  const orbit: number[] = [];
  const buf = new Int32Array(N);
  for (let i = 0; i < N; i++) {
    buf.fill(0);
    buf[i] = 1;
    table.insert(buf);
    depth.push(0);
    orbit.push(orbits[i]);
  }
  let [start, end, d, truncated] = [0, N, 0, false];
  while (end > start && d < budget.depth) {
    for (let k = start; k < end; k++) {
      for (let i = 0; i < N; i++) {
        if (!reflect(cartan, table, k, i, buf)) continue;
        if (table.insert(buf).added) {
          depth.push(d + 1);
          orbit.push(orbit[k]);
        }
      }
    }
    if (table.count > budget.maxRoots) {
      table.truncate(end);
      truncated = true;
      break;
    }
    [start, end, d] = [end, table.count, d + 1];
  }
  if (end === table.count && end === start) d = Math.max(0, d - 1); // the last layer was empty
  const count = table.count;
  const { edges, edgeGen, full } = reflectionEdges(cartan, table);
  return {
    size: N,
    count,
    coords: table.vectors(),
    depth: Uint16Array.from(depth.slice(0, count)),
    orbit: Uint8Array.from(orbit.slice(0, count)),
    full,
    edges,
    edgeGen,
    depthReached: d,
    truncated,
  };
}

/** s_i of root k into `out`; false if s_i fixes it or takes it to a negative root (k = α_i). */
function reflect(
  cartan: number[][],
  table: VectorTable,
  k: number,
  i: number,
  out: Int32Array,
): boolean {
  const N = table.dim;
  const data = table.data;
  const base = k * N;
  if (k === i) return false;
  let c = 0;
  for (let j = 0; j < N; j++) c += cartan[i][j] * data[base + j];
  if (c === 0) return false;
  for (let j = 0; j < N; j++) out[j] = data[base + j];
  out[i] -= c;
  if (Math.abs(out[i]) > LIMIT) throw new RangeError('root coefficients exceed the integer range');
  return true;
}

function reflectionEdges(cartan: number[][], table: VectorTable) {
  const N = table.dim;
  const buf = new Int32Array(N);
  const full = new Uint8Array(table.count);
  const pairs: number[] = [];
  const gens: number[] = [];
  for (let k = 0; k < table.count; k++) {
    for (let i = 0; i < N; i++) {
      if (!reflect(cartan, table, k, i, buf)) continue;
      full[k]++;
      const j = table.find(buf);
      if (j > k) {
        pairs.push(k, j);
        gens.push(i);
      }
    }
  }
  return { edges: Uint32Array.from(pairs), edgeGen: Uint8Array.from(gens), full };
}
