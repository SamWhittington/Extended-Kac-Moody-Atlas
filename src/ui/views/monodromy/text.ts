import type { AlgebraSpec, Monodromy } from '../../../engine/api';
import { headOf, specName } from '../../../spec';
import { algebraName, alpha, superscript } from '../../format';

const power = (x: string, n: number) => (n === 0 ? '' : n === 1 ? x : `${x}${superscript(n)}`);
const times = (n: number) => ['once', 'twice'][n - 1] ?? `${n} times`;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** 'x³y + y³' */
const formula = ([a, c, b]: Monodromy['exponents']): string =>
  `${power('x', a)}${power('y', c)} + ${power('y', b)}`;

/** The link f = 0: for c = 1 it is that of xᵃ + yᵇ⁻¹ with the circle y = 0. */
export function linkName({ exponents: [a, c, b], link }: Monodromy): string {
  const [p, q] = [a, b - c].sort((m, n) => m - n);
  // Circles of which any two are linked alike.
  if (link.length === 2 && !c) return `2 circles, linked ${times(q / p)}`;
  if (link.length === 3 && p === q) return '3 circles, any two linked once';
  const parts = link.length - c;
  const name = `the (${p}, ${q}) torus ${parts > 1 ? 'link' : 'knot'}`;
  const main = p === 2 && q === 3 ? 'the trefoil' : name;
  if (!c) return main;
  return `${main} and a circle ${parts > 1 ? 'linked once with each part' : `round which it winds ${times(a)}`}`;
}

/** A sum of simple roots, with long runs of equal coefficients cut short: 'α₁ + 2α₂ + … + 2α₇'. */
export function rootSum(coefficients: number[]): string {
  const runs: { c: number; from: number; to: number }[] = [];
  coefficients.forEach((c, i) => {
    const last = runs.at(-1);
    if (last && last.c === c) last.to = i;
    else runs.push({ c, from: i, to: i });
  });
  const sum = runs
    .filter(({ c }) => c !== 0)
    .flatMap(({ c, from, to }) => {
      const sign = c < 0 ? '−' : '+';
      const size = Math.abs(c) === 1 ? '' : Math.abs(c);
      const term = (i: number) => `${sign} ${size}${alpha(String(i + 1))}`;
      if (to - from > 2) return [term(from), `${sign} …`, term(to)];
      return Array.from({ length: to - from + 1 }, (_, k) => term(from + k));
    })
    .join(' ');
  return sum.replace(/^\+ /, '').replace(/^− /, '−');
}

/** Whose surface is shown, where the algebra has none of its own. */
export function whose(spec: AlgebraSpec, diagram: AlgebraSpec): string[] {
  const head = headOf(spec);
  const [own, part, whole] = [spec, head, diagram].map(algebraName);
  return [
    ...(specName(spec) === specName(head) ? [] : [`The finite part of ${own} is ${part}`]),
    ...(specName(head) === specName(diagram)
      ? []
      : [`${part} is the part of ${whole} fixed by a symmetry of the diagram of ${whole}`]),
  ];
}

/** What the picture shows, after so many complete turns, a line for each statement. */
export function describeSurface(data: Monodromy, chosen: number, turned: number): string[] {
  const { link, loops, turns } = data;
  const n = loops.length;
  const name = algebraName(data.diagram);
  const lines = [
    `The surface of ${name}: ${formula(data.exponents)}, genus ${(n + 1 - link.length) / 2}, its edge ${linkName(data)}`,
    `Its closed curves are sums of ${plural(n, 'loop')}${n === 1 ? '' : ', one for each simple root'}`,
  ];
  if (chosen < 0) return lines;
  const root = alpha(String(chosen + 1));
  const image = rootSum(turns[(turned || 1) % turns.length].map((row) => row[chosen]));
  const so = image === root ? 'itself' : image;
  return [
    turned
      ? `After ${plural(turned, 'turn')} the loop of ${root} has become ${so}`
      : `One turn makes the loop of ${root} into ${so}`,
    ...lines,
  ];
}
