import { expect, it } from 'vitest';
import { buildAlgebra } from '../src/engine/algebra/algebra';
import { parseSpec } from '../src/spec';
import { dynkinLayout } from '../src/ui/sidebar/dynkinLayout';

/** Labels of the main row, left to right. */
function row(name: string): string[] {
  const a = buildAlgebra(parseSpec(name)!);
  const { x, y } = dynkinLayout(a.cartan, a.r);
  const label = (i: number) => (i < a.r ? String(i + 1) : String(a.r - i));
  return a.cartan
    .map((_, i) => i)
    .filter((i) => y[i] === 0)
    .sort((i, j) => x[i] - x[j])
    .map(label);
}

it('draws the standard pictures', () => {
  expect(row('E8+1')).toEqual(['1', '3', '4', '5', '6', '7', '8', '0', '-1']);
  expect(row('C2+1')).toEqual(['-1', '0', '1', '2']);
  expect(row('C2+0')).toEqual(['0', '1', '2']);
  expect(row('B3+0')).toEqual(['1', '2', '3']); // α_0 forks off α_2, below
  expect(row('G2+2')).toEqual(['1', '2', '0', '-1', '-2']);
  expect(row('D5')).toEqual(['1', '2', '3', '4']);
  expect(row('A3+1')).toEqual(['1', '2', '3']); // the cycle: α_0 and the tail above
});

it('places every node at a distinct point', () => {
  for (const name of ['E6+3', 'D6+2', 'B4+1', 'A5+2', 'F4+4', 'A1+5']) {
    const a = buildAlgebra(parseSpec(name)!);
    const { x, y } = dynkinLayout(a.cartan, a.r);
    expect(new Set(x.map((v, i) => `${v},${y[i]}`)).size).toBe(a.size);
  }
});
