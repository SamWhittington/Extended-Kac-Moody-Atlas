import type { AlgebraInfo, Pearls, Subgroup } from '../../../engine/api';
import { count, rootString } from '../../format';
import { coxeterSymbol } from '../coxeterSymbol';

/** The affine diagram of the mirrors through a cusp, by the angles π/m of its tiling. */
function cuspName(m: number[]): string {
  const names: Record<string, string> = {
    '2,3,6': 'Ĝ₂',
    '2,4,4': 'Ĉ₂',
    '3,3,3': 'Â₂',
    '2,2,0': 'Â₁ × A₁',
    '0': 'Â₁',
  };
  return names[m.join()] ?? m.join();
}

/** The names of the kinds of cusp, with primes where several have the same diagram. */
export function cuspNames(cusps: Pearls['cusps']): string[] {
  const names = cusps.map((c) => cuspName(c.m));
  return names.map((n, i) => n + '′'.repeat(names.slice(0, i).filter((x) => x === n).length));
}

/** The null root of a pearl over the simple roots of the algebra. */
export function nullRoot(data: Pearls, group: Subgroup, info: AlgebraInfo, pearl: number): string {
  const n = data.orbit.rank;
  const coords = info.labels.map((_, i) =>
    group.roots.reduce((s, r, j) => s + data.nulls[n * pearl + j] * r[i], 0),
  );
  return rootString(coords, info.labels);
}

/** The densest packings by horoballs: of space (Böröczky), and by horodiscs of the plane. */
export const DENSEST = { packing: 0.8532760883, necklace: 3 / Math.PI, single: 1 };

const percent = (x: number) => `${(100 * x).toFixed(2)}%`;

/** What is so of the pearls on the screen, when they have this size in per cent. */
export function describe(data: Pearls, group: Subgroup, info: AlgebraInfo, size: number): string[] {
  const symbol = coxeterSymbol(group.cartan);
  if (data.kind === 'single') {
    return [
      `The affine Weyl group W${symbol} fixes one point at infinity, that of its null root`,
      `The null root is ${nullRoot(data, group, info, 0)}`,
      'The horoballs of its multiples lie one within another, a golden ring for each',
    ];
  }
  const kinds = [...new Set(data.cusps.map((c) => cuspName(c.m)))];
  const many = data.cusps.length;
  const lines = [
    `W${symbol}: ${many === 1 ? 'one kind' : `${many} kinds`} of pearl, tiled by ${kinds.join(' and ')} · ${count(data.orbit.count)} drawn`,
  ];
  const space = data.kind === 'packing' ? 'space' : 'the plane of their circle';
  if (data.density === null || data.volume === null)
    return [
      ...lines,
      `The chamber has infinite ${data.kind === 'packing' ? 'volume' : 'area'}`,
      `The pearls leave most of ${space} empty`,
    ];
  // The volume of a horoball over a piece of its horosphere goes as the square of its size.
  const share = data.density * (size / 100) ** (data.kind === 'packing' ? 2 : 1);
  const most = Math.abs(data.density - DENSEST[data.kind]) < 1e-8;
  const what =
    data.kind === 'packing' ? `volume ${data.volume.toFixed(6)}` : `area ${data.volume.toFixed(6)}`;
  if (size > 100) return [...lines, `The chamber has ${what}`, 'The pearls overlap'];
  return [
    ...lines,
    `The chamber has ${what}`,
    `The pearls fill ${percent(share)} of ${space}${
      size === 100 && most
        ? `, the most that ${data.kind === 'packing' ? 'horoballs' : 'horodiscs'} can`
        : ''
    }`,
  ];
}
