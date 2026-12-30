import type { AlgebraInfo, KnotPart, Knots } from '../../../engine/api';
import { alpha, count, rootString, superscript } from '../../format';

const degrees = (turns: number) => `${(360 * turns).toFixed(1)}°`;

/** For finite type the exponent m of the angle 2πm/h. */
const exponent = (part: KnotPart, h: number) => Math.round(part.turns * h);

export function partLabel(part: KnotPart, h: number | null): string {
  if (part.kind === 'stretch') return 'λ';
  if (part.kind === 'shift') return 'δ';
  if (h) return String(exponent(part, h));
  return part.fraction ? part.fraction.join('/') : degrees(part.turns);
}

export function partTitle(part: KnotPart, h: number | null): string {
  if (part.kind === 'stretch')
    return `The two null directions that w stretches and shrinks by λ = ${lambda(part)}`;
  if (part.kind === 'shift') return 'The direction of δ, along which w moves the roots';
  if (h) return `The plane of the exponent ${exponent(part, h)}: w turns it by ${turn(part)}`;
  return `A plane that w turns by ${turn(part)}`;
}

const lambda = (part: KnotPart) => Math.exp(part.rate).toFixed(6);

function turn(part: KnotPart): string {
  return part.fraction ? `${part.fraction.join('/')} of a turn` : degrees(part.turns);
}

/** What w does in one plane: by half a turn it reverses every direction there, be it one or two. */
const act = (part: KnotPart) =>
  part.turns === 0.5 ? 'reverses a direction' : `turns a plane by ${turn(part)}`;

function acts(a: KnotPart, b: KnotPart): string {
  // The exponents m and h − m belong to one plane.
  if (Math.abs(a.turns + b.turns - 1) < 1e-9)
    return (
      `turns one plane by ${turn(a)}` +
      (a.turns === b.turns ? '' : `, or ${turn(b)} the other way round`)
    );
  if (a.turns === 0.5 || b.turns === 0.5) return `${act(a)} and ${act(b)}`;
  return `turns the two planes by ${turn(a).replace(b.fraction ? ' of a turn' : /$^/, '')} and ${turn(b)}`;
}

/** The torus knots that have a name of their own, and their numbers in Rolfsen's table. */
const NAMES: Record<string, string> = {
  '2,3': 'the trefoil',
  '2,5': 'the cinquefoil 5₁',
  '2,7': '7₁',
  '2,9': '9₁',
  '3,4': '8₁₉',
  '3,5': '10₁₂₄',
};

const times = (n: number) => ['once', 'twice'][n - 1] ?? `${n} times`;

const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** What the picture shows, a line for each statement. */
export function describeKnots(data: Knots, info: AlgebraInfo): string[] {
  const [a, b] = [data.parts[data.pair[0]], data.parts[data.pair[1]]];
  const roots = data.orbit.length;
  if (!b) {
    return a.kind === 'turn'
      ? ['w reverses the only axis there is, by half a turn through a second dimension']
      : ['w carries the roots along a line: they gather where it ends, at δ and at −δ'];
  }
  const curves = data.closed.length;
  if (b.kind === 'stretch')
    return [
      `w ${act(a)} and stretches a direction by λ = ${lambda(b)}`,
      `${plural(curves, 'strand')}: the simple roots, their negatives and their orbits`,
    ];
  if (b.kind === 'shift') {
    const round = data.closed.reduce((s, x) => s + x, 0);
    return [
      `w ${act(a)} and moves the roots along δ`,
      `${plural(curves - round, 'strand')} from −δ to δ or back${round ? `, and ${plural(round, 'circle')} of roots that do not climb` : ''}`,
    ];
  }
  const lines = [`w ${acts(a, b)}`];
  if (!data.winding) {
    lines.push(
      `${plural(curves, 'strand')} through the simple roots and their negatives, which never close`,
    );
    return lines;
  }
  const [p, q] = data.winding;
  const what = data.whole
    ? `${count(roots)} roots${info.kind === 'affine' ? ' up to δ' : ''}`
    : 'The orbits of the simple roots';
  const circles = circlesOf(data);
  const knots = curves - circles;
  const knot = `(${p}, ${q}) torus knot`;
  const kinds = [
    ...(knots ? [plural(knots, knot)] : []),
    ...(circles ? [plural(circles, 'circle')] : []),
  ];
  lines.push(`${what} on ${kinds.join(' and ')}`);
  const facts = [
    ...(knots && p > 1 && q > 1
      ? [`a true knot${NAMES[`${p},${q}`] ? `, ${NAMES[`${p},${q}`]}` : ''}`]
      : []),
    ...(knots > 1
      ? [`${knots === 2 ? 'the' : 'any'} two${circles ? ' knots' : ''} linked ${times(p * q)}`]
      : []),
  ];
  if (facts.length) lines.push(facts.join(' · ').replace(/^./, (c) => c.toUpperCase()));
  const shells = shellsOf(data);
  if (shells) lines.push(shells);
  if (data.hidden)
    lines.push(
      `${plural(data.hidden, 'root')} at right angles to both planes ${data.hidden === 1 ? 'is' : 'are'} not shown`,
    );
  return lines;
}

/** The curves on which one of the two coordinates vanishes. */
function circlesOf(data: Knots): number {
  let circles = 0;
  for (let c = 0; c < data.closed.length; c++) {
    const p = data.curves.subarray(4 * c, 4 * c + 4);
    if (Math.min(Math.hypot(p[0], p[1]), Math.hypot(p[2], p[3])) < 1e-6) circles++;
  }
  return circles;
}

/** Roots of different lengths that lie in the same directions. */
function shellsOf(data: Knots): string | null {
  const per = data.orbit.length / data.beadTime.length;
  if (per === 1 || !Number.isInteger(per)) return null;
  const ratios = new Set<string>();
  for (let i = 0; i < data.orbit.length; i += per)
    ratios.add((data.rootLength[i] / data.rootLength[i + per - 1]).toFixed(4));
  const [ratio] = ratios;
  if (ratios.size > 1) return null;
  const golden = Math.abs(Number(ratio) - (1 + Math.sqrt(5)) / 2) < 1e-3;
  if (Number(ratio) < 1.0001) return `Every bead is ${per} roots that fall together`;
  return `Every bead is ${per} roots, one ${ratio}${golden ? ' = (1 + √5)/2' : ''} times as long as the other here`;
}

/** The name of a root, and how the Coxeter element makes it from the root its orbit starts with. */
export function rootText(
  data: Knots,
  i: number,
  info: AlgebraInfo,
): { name: string; orbit: string } {
  const at = (k: number) => data.roots.subarray(k * data.size, (k + 1) * data.size);
  const affine = info.kind === 'affine' && data.whole ? ', up to multiples of δ' : '';
  const name = rootString(at(i), info.labels);
  const seed = data.rootSeed[i];
  const start = at(seed);
  const height = start.reduce((s, c) => s + c, 0);
  const simple = Math.abs(height) === 1 && start.filter((c) => c !== 0).length === 1;
  const from = simple
    ? `${height < 0 ? '−' : ''}${alpha(info.labels[start.findIndex((c) => c !== 0)])}`
    : `(${rootString(start, info.labels)})`;
  const k = data.rootStep[i];
  const orbit =
    k === 0
      ? 'where its orbit starts'
      : `= ${from[0] === '−' ? '−' : ''}w${k === 1 ? '' : superscript(k)} ${from.replace(/^−/, '')}`;
  return { name, orbit: orbit + affine };
}
