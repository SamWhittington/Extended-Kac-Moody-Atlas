import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { parseSpec } from '../src/spec';
import { fromHash, reducer, toHash, validRoots } from '../src/ui/state';

const engine = createEngine();
const spec = (name: string) => parseSpec(name)!;

group('root edges in the URL and across algebras', () => {
  it('default to the polytope for finite types and to the Coxeter orbits otherwise', () => {
    expect(fromHash('#E8/roots').roots.edges).toBe('nearest');
    expect(fromHash('#G2+1/roots').roots.edges).toBe('coxeter');
    expect(fromHash('#G2+1/roots?edges=nearest').roots.edges).toBe('nearest');
  });

  it('write only the edges that differ from the default of the algebra', () => {
    for (const hash of [
      '#E8/roots',
      '#G2+1/roots',
      '#G2+1/roots?edges=nearest',
      '#E8/roots?edges=coxeter',
    ])
      expect(toHash(fromHash(hash))).toBe(hash);
  });

  it('follow the default when the algebra changes, and keep a choice', () => {
    const change = (hash: string, name: string) =>
      reducer(fromHash(hash), { type: 'spec', spec: spec(name) }).roots.edges;
    expect(change('#E8/roots', 'E8+1')).toBe('coxeter');
    expect(change('#E8+1/roots', 'E8')).toBe('nearest');
    expect(change('#E8+1/roots?edges=nearest', 'G2+1')).toBe('nearest');
    expect(change('#E8/roots?edges=reflections', 'E8+1')).toBe('reflections');
  });

  it('follow the layout shown in place of one the algebra lacks, unless chosen', () => {
    const info = engine.describe(spec('A1+1'));
    const shown = (hash: string) => validRoots(fromHash(hash).roots, info);
    expect(shown('#A1+1/roots')).toMatchObject({ layout: 'force2d', edges: 'reflections' });
    expect(shown('#A1+1/roots?edges=nearest')).toMatchObject({
      layout: 'force2d',
      edges: 'nearest',
    });
  });
});
