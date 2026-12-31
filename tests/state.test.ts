import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { parseSpec } from '../src/spec';
import {
  fromHash,
  orbitsChosen,
  orbitsOffered,
  reducer,
  toHash,
  validRoots,
} from '../src/ui/state';
import { GALLERY, pictureOf } from '../src/ui/gallery';
import { MORE_VIEWS } from '../src/ui/options';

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

group('the orbits of the Coxeter element as the roots drawn', () => {
  it('are the choice by default, and kept in the URL when declined', () => {
    expect(fromHash('#E8+1/roots?edges=nearest').roots.orbits).toBe(true);
    expect(fromHash('#E8+1/roots?edges=nearest&orbits=false').roots.orbits).toBe(false);
    for (const hash of ['#E8+1/roots?edges=nearest', '#E8+1/roots?edges=nearest&orbits=false'])
      expect(toHash(fromHash(hash))).toBe(hash);
  });

  it('have a reflection depth of their own: the simple roots alone unless more is asked', () => {
    expect(fromHash('#E8+1/roots?edges=nearest').roots.orbitDepth).toBe(0);
    const deeper = fromHash('#E8+1/roots?edges=nearest&orbitDepth=4');
    expect(deeper.roots.orbitDepth).toBe(4);
    // The depth of the roots drawn without the orbits is another: it keeps its default.
    expect(deeper.roots.depth).toBe(fromHash('#E8+1/roots').roots.depth);
    expect(toHash(deeper)).toBe('#E8+1/roots?edges=nearest&orbitDepth=4');
    expect(fromHash('#E8+1/roots?edges=nearest&orbitDepth=-3').roots.orbitDepth).toBe(0);
  });

  it('are offered for the nearest edges of an extended algebra in a Coxeter plane only', () => {
    const at = (hash: string) => {
      const state = fromHash(hash);
      return [orbitsOffered(state.roots, state.spec), orbitsChosen(state.roots, state.spec)];
    };
    expect(at('#E8+1/roots?edges=nearest')).toEqual([true, true]);
    expect(at('#E8+1/roots?edges=nearest&orbits=false')).toEqual([true, false]);
    // The default edges of an extended algebra are its orbit circles (Fig. 7), within the depth.
    expect(at('#E8+1/roots')).toEqual([false, false]);
    expect(at('#E8+1/roots?edges=nearest&layout=force2d')).toEqual([false, false]);
    // Finite and affine types are drawn as before.
    expect(at('#E8/roots')).toEqual([false, false]);
    expect(at('#E8+0/roots?edges=nearest')).toEqual([false, false]);
  });
});

group('the views of the gallery', () => {
  const entries = GALLERY.flatMap((g) => g.views);
  const views = entries.map((v) => v.view);

  it('are all in the menu, under one subject each, with a picture', () => {
    expect([...views].sort()).toEqual([...MORE_VIEWS].sort());
    for (const v of entries) expect(pictureOf(v), v.view).toBeTruthy();
  });

  it('open from the URL and return to it with their options', () => {
    for (const view of views) {
      const state = fromHash(`#G2+1/${view}`);
      expect(state.view).toBe(view);
      expect(toHash(state)).toBe(`#G2+1/${view}`);
    }
    expect(toHash(fromHash('#A1+1/quantum?group=2'))).toBe('#A1+1/quantum?group=2');
  });

  it('give way to the first view where the address was cut off within a character', () => {
    for (const hash of ['#%', '#E8%2', '#%E0%A4%A/disk'])
      expect(fromHash(hash)).toEqual(fromHash(''));
  });

  it('ignore options they do not have and values out of range', () => {
    expect(toHash(fromHash('#A1+1/quantum?layout=force&group=-4&nonsense=1'))).toBe(
      '#A1+1/quantum',
    );
  });

  it('go back to the first subgroup when the algebra changes', () => {
    const state = reducer(fromHash('#A1+1/quantum?group=2'), {
      type: 'spec',
      spec: spec('G2+1'),
    });
    expect(state.quantum.group).toBe(0);
  });
});
