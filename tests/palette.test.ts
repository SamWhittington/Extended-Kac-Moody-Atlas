import { describe as group, expect, it } from 'vitest';
import { createEngine } from '../src/engine';
import { difference, oklab, palette } from '../src/render/glass/palette';
import { parseSpec } from '../src/spec';

const engine = createEngine();
const NAMES = ['A3', 'B3', 'A2+0', 'C2+0', 'G2+0', 'A1+1', 'B2+1', 'G2+1'];

group('the colours of the glass', () => {
  it.each(NAMES)('%s: no two states look alike, least of all neighbours', (name) => {
    const spec = parseSpec(name)!;
    for (const g of engine.subgroups(spec, 3)) {
      const { next } = engine.automaton(spec, g.roots);
      const count = next.length / 3;
      const labs = palette(count, next).map(oklab);
      expect(labs).toHaveLength(count);
      for (let i = 0; i < count; i++) {
        for (let j = 0; j < i; j++) {
          // 0.02 is about the least difference seen in OKLab.
          expect(difference(labs[i], labs[j]), `states ${j} and ${i}`).toBeGreaterThan(0.045);
        }
        for (let s = 0; s < 3; s++) {
          const to = next[3 * i + s];
          if (to >= 0) expect(difference(labs[i], labs[to])).toBeGreaterThan(0.17);
        }
        // The clear pane, where words begin, stands out from all.
        if (i) expect(difference(labs[i], labs[0])).toBeGreaterThan(0.12);
      }
    }
  });
});
