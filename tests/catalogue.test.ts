import { expect, it } from 'vitest';
import type { AlgebraSpec } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { FAMILIES, MAX_EXT, rankRange, specName, twists } from '../src/spec';

const engine = createEngine();

/**
 * Every family at its smallest and largest rank: finite, affine, n = 1 and n = MAX_EXT; and every
 * twisted family likewise, affine and extended.
 */
const CATALOGUE: AlgebraSpec[] = FAMILIES.flatMap((family) => [
  ...[...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, MAX_EXT].map((ext) => ({ family, rank, ext })),
  ),
  ...twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, MAX_EXT].map((ext) => ({ family, rank, ext, twist })),
    ),
  ),
]);

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s: every view has data', (_, spec) => {
  const info = engine.describe(spec);
  const layout =
    info.kind === 'finite' || info.coxeter.planeAngles.length
      ? 'coxeter'
      : info.kind === 'affine'
        ? 'affine3d'
        : 'force';
  const roots = engine.rootScene(spec, {
    depth: 8,
    signed: true,
    prune: true,
    layout,
    plane: 0,
    edges: 'coxeter',
  });
  expect(roots.count).toBeGreaterThan(0);
  expect(roots.positions.every(Number.isFinite)).toBe(true);
  const triangles = engine.subgroups(spec, 3);
  if (info.cartan.length >= 3) expect(triangles.length).toBeGreaterThan(0);
  if (triangles[0]) engine.diskScene(spec, triangles[0].roots);
  if (info.kind === 'lorentzian' && info.cartan.length >= 4) {
    const tetrahedra = engine.subgroups(spec, 4);
    expect(tetrahedra.length).toBeGreaterThan(0);
    expect(
      engine.ballScene(spec, tetrahedra[0].roots, { depth: 8, minAngle: 0.012 }).count,
    ).toBeGreaterThan(0);
  }
});
