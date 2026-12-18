import { expect, it } from 'vitest';
import { orbitRepresentatives, representative } from '../src/ui/views/words';

const coxeter = (m01: number, m02: number, m12: number) => [
  [1, m01, m02],
  [m01, 1, m12],
  [m02, m12, 1],
];

it('generators joined by m = 3 bonds are conjugate', () => {
  // (2,3,∞) of A1+1: α0 and α-1 are joined by a single bond, α1 is alone.
  expect(orbitRepresentatives(coxeter(0, 2, 3))).toEqual([0, 1]);
  expect(representative(coxeter(0, 2, 3), 2)).toBe(1);
  // (3,3,3): one orbit; (2,6,6): three.
  expect(orbitRepresentatives(coxeter(3, 3, 3))).toEqual([0]);
  expect(orbitRepresentatives(coxeter(2, 6, 6))).toEqual([0, 1, 2]);
  // A chain 0 — 1 — 2 through the middle generator.
  expect(representative(coxeter(3, 2, 3), 2)).toBe(0);
});
