import type { AlgebraInfo, AlgebraSpec, ComplexTime, Resonances } from '../../../engine/api';
import { algebraName, fixed } from '../../format';
import type { Fact } from '../Chrome';

/** So many walls are listed at most: a line. */
const LISTED = 13;

/** The walls that are the strongest in turn, on the part of the real axis that is seen at first. */
export function wallsInTurn({ home, changes, walls }: ComplexTime) {
  const before = (t: number) => changes.filter((c) => c < t).length;
  const [first, last] = [before(home.x - home.r), before(home.x + home.r)];
  // Of a long list the middle.
  const from = first + Math.max(0, Math.ceil((last + 1 - first - LISTED) / 2));
  const to = Math.min(last + 1, from + LISTED);
  return { list: [...walls.slice(from, to)], before: from > 0, after: to < walls.length };
}

/** Between which times the solution exists. */
export function lifetime({ from, to }: ComplexTime): string {
  const [a, b] = [from, to].map((t) => fixed(t, 4));
  if (isFinite(from) && isFinite(to)) return `The solution lasts from t = ${a} to ${b}`;
  if (isFinite(from)) return `The solution begins at t = ${a} and lasts for ever`;
  if (isFinite(to)) return `The solution has always been there and ends at t = ${b}`;
  return 'The solution lasts for ever, forwards and backwards';
}

/** x + iy, with decimals enough to tell apart the points that far from each other. */
export function complex([x, y]: [number, number], apart: number): string {
  const digits = Math.min(Math.max(4, Math.ceil(-Math.log10(apart))), 14);
  return `${fixed(x, digits)} ${y < 0 ? '−' : '+'} ${Math.abs(y).toFixed(digits)}i`;
}

const power = ([re, im]: [number, number]) => {
  const near = Math.abs(re - Math.round(re)) < 1e-6;
  const real = re === 0.5 ? '½' : near ? String(Math.round(re)) : re.toFixed(2);
  // Not to be broken between lines.
  return im ? `${real}\u00a0±\u00a0${im.toFixed(2)}i` : real;
};

/** What is so of the algebra. */
export function facts(r: Resonances | null, spec: AlgebraSpec, info: AlgebraInfo): Fact[] {
  const name = algebraName(spec);
  const powers = r?.powers.map(power) ?? [];
  const some =
    powers.length > 6 ? `${powers.slice(0, 4).join(', ')}, …, ${powers.at(-1)}` : powers.join(', ');
  const where =
    'the powers of t − t₀ with which free constants enter where all the exponentials have a double pole at the same t₀';
  if (info.kind === 'finite')
    return [
      {
        title: `Resonances ${some}`,
        body: `${where}. For a finite algebra they are whole numbers: the degrees of ${name}`,
      },
      {
        title: 'Sums of exponentials',
        body: 'φ is made of the logarithms of functions τᵢ(t), each a finite sum of exponentials of t. The poles are their zeros',
      },
    ];
  if (info.kind === 'affine')
    return [
      {
        title: 'Theta functions',
        body:
          `(δ, φ) is constant, as the starting velocity is chosen with (δ, φ′) = 0. The functions τᵢ(t) are then theta functions along a line, up to simple factors` +
          (info.cartan.length === 2 ? ', and the picture repeats itself in two directions' : ''),
      },
      {
        title: 'No resonances',
        body: 'the exponentials, each to the power of its mark, multiply to a constant: they cannot all have a pole at the same time',
      },
    ];
  return [
    r
      ? {
          title: `Resonances ${some}`,
          body: `${where}. As for every extended algebra not all are whole numbers, so that t₀ is in general not a pole but a branch point`,
        }
      : {
          title: 'No resonances',
          body: 'one coefficient of the Weyl vector of the dual algebra vanishes, so the exponentials cannot all have a double pole at the same time',
        },
    {
      title: 'Where the poles crowd',
      body: 'towards the edge the poles come closer and closer together. It looks like a natural boundary, beyond which nothing can be continued, but that has not been proved. Zoom in for more of them',
    },
  ];
}
