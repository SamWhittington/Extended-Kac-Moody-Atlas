import { bondLabel } from '../../format';

/** Honeycombs, tilings of the 3-sphere included, that have a name of their own. */
const NAMES: Record<string, string> = {
  '{3, 3, 3}': 'the 5-cell',
  '{4, 3, 3}': 'the tesseract',
  '{3, 3, 4}': 'the 16-cell',
  '{3, 4, 3}': 'the 24-cell',
  'r{3, 3, 3}': 'the rectified 5-cell',
  'r{3, 3, 4}': 'the 24-cell',
  'r{4, 3, 3}': 'the rectified tesseract',
  'r{3, 4, 3}': 'the rectified 24-cell',
  '{4, 3, 4}': 'the cubic honeycomb',
  '{6, 3, 3}': 'the hexagonal tiling honeycomb',
  '{3, 3, 6}': 'the order-6 tetrahedral honeycomb',
  '{4, 4, 3}': 'the square tiling honeycomb',
  '{3, 4, 4}': 'the order-4 octahedral honeycomb',
  '{4, 4, 4}': 'the order-4 square tiling honeycomb',
  '{6, 3, 4}': 'the order-4 hexagonal tiling honeycomb',
  '{4, 3, 6}': 'the order-6 cubic honeycomb',
  '{6, 3, 6}': 'the order-6 hexagonal tiling honeycomb',
  '{3, 6, 3}': 'the triangular tiling honeycomb',
};

/** The nodes in order along a linear diagram; null for a diagram that branches or closes up. */
export function pathOf(cartan: number[][]): number[] | null {
  const n = cartan.length;
  const nbrs = cartan.map((row, i) => row.flatMap((a, j) => (i !== j && a !== 0 ? [j] : [])));
  const ends = nbrs.flatMap((l, i) => (l.length === 1 ? [i] : []));
  if (ends.length !== 2 || nbrs.some((l) => l.length > 2)) return null;
  const path = [ends[0]];
  while (path.length < n) {
    const next = nbrs[path[path.length - 1]].find((j) => !path.includes(j));
    if (next === undefined) return null;
    path.push(next);
  }
  return path;
}

/**
 * The extended Schläfli symbol of the honeycomb with the given nodes ringed, for a linear diagram
 * whose mirrors all meet or are parallel, with its name if it has one; null otherwise. {p, q, r}
 * has its first node ringed, r{…} the second, t{…} the first two, and so on.
 */
export function honeycombName(cartan: number[][], ring: number): string | null {
  const path = pathOf(cartan);
  if (!path) return null;
  const product = (i: number, j: number) => cartan[i][j] * cartan[j][i];
  const symbol = (nodes: number[]) => {
    const bonds = nodes.slice(1).map((v, k) => product(nodes[k], v));
    const at = nodes.flatMap((v, k) => (ring & (1 << v) ? [k] : []));
    return { at, text: `{${bonds.map(bondLabel).join(', ')}}`, far: bonds.some((p) => p > 4) };
  };
  // Read the diagram from the end that puts the ringed nodes first.
  const [a, b] = [symbol(path), symbol([...path].reverse())];
  if (a.far) return null;
  const order = compare(a.at, b.at);
  const { at, text } = order < 0 || (order === 0 && a.text <= b.text) ? a : b;
  const prefix =
    { '0': '', '1': 'r', '0,1': 't', '1,2': '2t' }[at.join()] ??
    `t${at.map((k) => '₀₁₂₃'[k]).join('')}`;
  const name = prefix + text;
  return NAMES[name] ? `${name}, ${NAMES[name]}` : name;
}

function compare(a: number[], b: number[]): number {
  const k = a.findIndex((x, i) => x !== b[i]);
  return k < 0 ? 0 : a[k] - b[k];
}
