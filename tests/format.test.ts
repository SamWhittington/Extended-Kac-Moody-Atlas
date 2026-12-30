import { expect, it } from 'vitest';
import { algebraName, plural, rootString } from '../src/ui/format';

it('writes roots as combinations of simple roots', () => {
  const labels = ['1', '2', '0', '-1'];
  expect(rootString([1, 0, 0, 0], labels)).toBe('α₁');
  expect(rootString([-1, 0, 0, 0], labels)).toBe('−α₁');
  expect(rootString([2, 3, 0, -1], labels)).toBe('2α₁ + 3α₂ − α₋₁');
  expect(rootString([0, -2, -1, 0], labels)).toBe('−2α₂ − α₀');
});

it('names algebras typographically', () => {
  expect(algebraName({ family: 'E', rank: 8, ext: null })).toBe('E₈');
  expect(algebraName({ family: 'E', rank: 8, ext: 0 })).toBe('E₈⁽¹⁾');
  expect(algebraName({ family: 'A', rank: 12, ext: 10 })).toBe('A₁₂⁺¹⁰');
});

it('counts things in the right number', () => {
  expect([0, 1, 2400].map((n) => plural(n, 'edge'))).toEqual(['0 edges', '1 edge', '2,400 edges']);
});
