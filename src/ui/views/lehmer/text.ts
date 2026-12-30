import type { AlgebraSpec, Blowup } from '../../../engine/api';
import { E_SERIES, seriesIndex } from '../../../spec';
import { algebraName, subscript, superscript } from '../../format';

const E = (m: number) => `E${subscript(m)}`;
export const pointName = (i: number) => `p${subscript(i + 1)}`;

/** 'E₈', or where the algebra goes by another name as well 'E₁₀ = E₈⁺¹'. */
export function memberName(m: number): string {
  const other = algebraName(E_SERIES[m - 4]);
  return other === E(m) ? other : `${E(m)} = ${other}`;
}

/** What the map is, and what it has done so far. */
export function describe(map: Blowup, spec: AlgebraSpec, steps: number, plane: number): string[] {
  const { m, order, planes } = map;
  const outside = seriesIndex(spec) === null;
  const cycle = planes.length > 1;
  return [
    ...(outside
      ? [`${algebraName(spec)} has no such map: blown-up planes have the diagrams Eₘ. Shown is E₁₀`]
      : []),
    `${memberName(m)}: ${growth(map)}${cycle ? ` · plane ${plane + 1} of ${planes.length}` : ''}`,
    ...(cycle ? ['With real points no plane goes to itself: each step leads on to the next'] : []),
    ...(steps ? [order ? ofPeriod(m, order, steps) : `Step ${steps}`] : []),
  ];
}

function growth({ m, order, radius, degree }: Blowup): string {
  if (order) return `f has order ${order}, the Coxeter number`;
  if (!degree) return 'entropy 0, each cubic of a pencil goes to itself';
  const kind = m === 10 ? 'Lehmer’s number' : `a Salem number of degree ${degree}`;
  return `λ = ${radius.toFixed(6)}, ${kind} · entropy log λ = ${Math.log(radius).toFixed(4)}`;
}

/** Where in its period a map of finite order is. */
function ofPeriod(m: number, order: number, steps: number): string {
  if (steps === order) return `After ${steps} steps every point is back`;
  if (2 * steps !== order) return `Step ${steps} of ${order}`;
  const name = { 7: 'the Geiser involution', 8: 'the Bertini involution' }[m] ?? 'an involution';
  return `Half of the period: f${superscript(steps)} is ${name}`;
}

/** The lines that f crushes to p₂, p₃ and p₄, and those into which it opens p₁, p₂ and p₃. */
const CRUSHED: Record<number, string> = { 1: 'p₂p₃', 2: 'p₁p₃', 3: 'p₁p₂' };
const OPENED = ['p₃p₄', 'p₂p₄', 'p₂p₃'];

/** What is at a star: for each point there its name and place, and what the map does with it. */
export function starText({ m, planes }: Blowup, plane: number, index: number): string[][] {
  const { points } = planes[plane];
  const [before, after] =
    planes.length > 1 ? [' of the plane before', ' of the next plane'] : ['', ''];
  const same = (p: number[]) => p.every((x, j) => Math.abs(x - points[index][j]) < 1e-6);
  const here = points.flatMap((p, i) => (same(p) ? [i] : []));
  return here.map((i) => [
    i === here[0]
      ? `${pointName(i)} = ${place(points[i])}`
      : `${pointName(i)}, a direction at ${pointName(here[0])}`,
    ...(CRUSHED[i] ? [`f crushes the line ${CRUSHED[i]}${before} to it`] : []),
    OPENED[i]
      ? `f opens it into the line ${OPENED[i]}${after}`
      : `f takes it to ${pointName((i + 1) % m)}${after}`,
  ]);
}

const signed = (c: number, digits: number) =>
  (Number(c.toFixed(digits)) < 0 ? '−' : '') + Math.abs(c).toFixed(digits);

function place([x, y, z]: number[]): string {
  if (Math.abs(z) < 1e-9)
    return `(${Math.abs(x) < 1e-9 ? '0 : 1' : `1 : ${signed(y / x, 4).replace(/\.?0+$/, '')}`} : 0), at infinity`;
  return `(${signed(x / z, 4)}, ${signed(y / z, 4)})`;
}
