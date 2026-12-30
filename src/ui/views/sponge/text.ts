import type { AlgebraSpec, SliceFactor, Sponge } from '../../../engine/api';
import { headOf } from '../../../spec';
import { algebraName, alpha, count, subscript, superscript } from '../../format';
import type { Fact } from '../Chrome';

/** 'A₂', or 'Ã₂' for short roots, which only chains of equal ones are. */
const factorName = ({ type, short }: SliceFactor): string =>
  `${short ? 'Ã' : type[0]}${subscript(type.slice(1))}`;

/** 'A₃', 'A₂Ã₁', 'A₁³'; 'A₂+A₁' where the A₁ is from the lattice of the tail. */
function sliceName(slice: SliceFactor[]): string {
  const product = (factors: SliceFactor[]) => {
    const names = factors.map(factorName);
    return [...new Set(names)]
      .map((n) => {
        const times = names.filter((x) => x === n).length;
        return times > 1 ? n + superscript(times) : n;
      })
      .join('');
  };
  const tail = product(slice.filter((f) => f.from === 'tail'));
  return product(slice.filter((f) => f.from !== 'tail')) + (tail && `+${tail}`);
}

/** The names of the slices, with primes where the Weyl group has several classes of one type. */
export function sliceNames(slices: SliceFactor[][]): string[] {
  const names = slices.map(sliceName);
  return names.map((n, i) => n + '′'.repeat(names.slice(0, i).filter((x) => x === n).length));
}

/** The names of the simple roots that span a slice, in the order of its three angles. */
export function rootLabels(slice: SliceFactor[]): string[] {
  let more = 0;
  return slice.flatMap((f) =>
    f.nodes.map((i) => (f.from === 'algebra' ? alpha(String(i + 1)) : `β${subscript(++more)}`)),
  );
}

export function sliceTitle(slice: SliceFactor[], spec: AlgebraSpec): string {
  const names = (from: SliceFactor['from']) => slice.filter((f) => f.from === from);
  const own = names('algebra').flatMap((f) => f.nodes.map((i) => alpha(String(i + 1))));
  const some = [
    own.length ? `${own.join(', ')} of ${algebraName(headOf(spec))}` : '',
    ...names('tail').map((f) => `${factorName(f)} in the lattice A${subscript(spec.ext! - 1)}`),
  ].filter(Boolean);
  return `The torus of dimension 3 spanned by ${some.join(' and ')}`;
}

const weightName = (weight: number[]): string =>
  weight.flatMap((x, i) => (x ? [`${x > 1 ? x : ''}ω${subscript(i + 1)}`] : [])).join(' + ');

/** A level-one representation of the affine algebra has the theta function of a coset. */
const levelOne = (spec: AlgebraSpec) =>
  !spec.twist && spec.ext === 0 && 'ADE'.includes(spec.family);

/** The names of the representations or cosets, and what they are. */
export function moduleNames(data: Sponge, spec: AlgebraSpec): { label: string; title: string }[] {
  const met = new Map<number, number>();
  return data.modules.map(({ weight, dimension }, k) => {
    const name = weightName(weight);
    if (dimension === null) {
      const node = weight.indexOf(1) + 1;
      const module = levelOne(spec)
        ? `: the weights of the level-one representation with highest weight Λ${subscript(node)}`
        : '';
      return k
        ? { label: `${name} + L`, title: `The vectors of the lattice L moved by ${name}${module}` }
        : { label: 'L', title: `The vectors of the lattice L${module}` };
    }
    const same = met.get(dimension) ?? 0;
    met.set(dimension, same + 1);
    return {
      label: `${count(dimension)}${'′'.repeat(same)}`,
      title: `The ${k ? '' : 'adjoint '}representation with highest weight ${name}, of dimension ${count(dimension)}`,
    };
  });
}

/** What the lattice of the theta function is. */
function latticeName(spec: AlgebraSpec): string {
  const g = algebraName(headOf(spec));
  if (spec.ext === 0)
    return levelOne(spec)
      ? `Q(${g})`
      : `the lattice M of the translations in the Weyl group of ${algebraName(spec)}`;
  return `Q(${g})${spec.ext! > 1 ? ` ⊕ A${subscript(spec.ext! - 1)}` : ''}`;
}

/** The function on the screen: of what, and where. */
export function subject(data: Sponge, spec: AlgebraSpec, name: string, height: number): string {
  const slice = data.slices[data.slice];
  const torus = `on the torus of ${sliceNames(data.slices)[data.slice]}`;
  const fillers = slice.filter((f) => f.from === 'filler').length;
  if (data.kind === 'theta') {
    const more = fillers ? ` with ${fillers === 1 ? 'one A₁' : 'two A₁'} added` : '';
    const lattice = `${latticeName(spec)}${more}`;
    const at = `at τ = ${(height / 100).toFixed(2)}i, ${torus}`;
    return data.module ? `Θ of ${name}, L = ${lattice}, ${at}` : `Θ of ${lattice} ${at}`;
  }
  const g = algebraName(spec);
  if (spec.rank === 1) return `χ of the sum of ${name}, one for each of three A₁, ${torus}`;
  if (fillers) return `χ of the sum of ${name} of ${g} and 3 of A₁, ${torus}`;
  return `χ of ${data.module ? `${name}` : `the adjoint ${name}`} of ${g} ${torus}`;
}

/** '248 = 15 + 10·6 + 16·4 + 16·4̄ + 45·1' under the algebra of the slice; null if there is one part. */
export function partsText(data: Sponge, name: string): string | null {
  if (data.parts.length < 2) return null;
  const slice = data.slices[data.slice];
  const terms = data.parts.map(({ factors, times }) => {
    const names = factors.map(({ weight, dimension }, i) => {
      // Of two duals the one whose first labels are the smaller gets the bar.
      const back = [...weight].reverse();
      const k = weight.findIndex((x, j) => x !== back[j]);
      const barred = slice[i].type[0] === 'A' && k >= 0 && weight[k] < back[k];
      return `${dimension}${barred ? '\u0304' : ''}`;
    });
    const part = names.length > 1 ? `(${names.join(',')})` : names[0];
    return `${times > 1 ? `${count(times)}·` : ''}${part}`;
  });
  const shown = terms.length > 9 ? [...terms.slice(0, 8), '…'] : terms;
  return `${name} = ${shown.join(' + ')} under ${sliceNames(data.slices)[data.slice]}`;
}

/** A value of a function to about three figures, whole numbers as such. */
export function valueText(x: number, { greatest }: Sponge): string {
  const whole = Math.round(x);
  if (Math.abs(x - whole) < 1e-5 * Math.min(1, greatest)) return count(whole + 0).replace('-', '−');
  const power = Math.floor(Math.log10(Math.abs(x)));
  const text =
    power < -3
      ? `${(x / 10 ** power).toFixed(2)}·10${superscript(power)}`
      : x.toFixed(Math.max(0, 2 - power));
  return text.replace('-', '−');
}

export function levelText(data: Sponge, fill: number): string {
  const f = data.kind === 'character' ? 'Re χ' : 'Θ';
  const [level, least, greatest] = [data.levels[fill], data.least, data.greatest].map((x) =>
    valueText(x, data),
  );
  return `${f} ≥ ${level} on ${fill}% of the torus · from ${least} to ${greatest}`;
}

/** The shape of the solid in a cell of its periods, by its Euler number and its pieces. */
export function shapeText(data: Sponge, fill: number): string {
  const [euler, pieces, hollows] = [data.euler[fill], data.pieces[fill], data.hollows[fill]];
  const [solid, space] = [data.solidWays[fill], data.spaceWays[fill]];
  const some = (n: number, what: string) => `${n === 1 ? 'one' : n} ${what}${n > 1 ? 's' : ''}`;
  if (!data.sure[fill]) return 'At this level necks are just opening or closing';
  const cell = 'In each cell of the periods';
  // Balls have Euler number 1, and every handle takes 1 away.
  const bodies = (n: number, ball: string, body: string) =>
    n === euler
      ? `${cell}: ${some(n, ball)}`
      : `${cell}: ${some(n, body)} with ${some(n - euler, 'handle')}${n > 1 ? ' in all' : ''}`;
  if (solid === 0 && hollows === 1) return bodies(pieces, 'separate ball', 'separate piece');
  if (space === 0 && pieces === 1) return bodies(hollows, 'closed hollow', 'closed hollow');
  if (pieces === 1 && hollows === 1 && euler === 0)
    return `${cell}: a ${['column', 'sheet', 'tunnel'][solid - 1]} without end`;
  // The wall is connected, as one side of it runs on in all directions.
  if (pieces === 1 && hollows === 1 && Math.max(solid, space) === 3)
    return `${cell}: a wall of genus ${1 - euler} between two mazes`;
  const number = String(2 * euler).replace('-', '−');
  return `${cell}: ${some(pieces, 'piece')} and ${some(hollows, 'hollow')}, the wall with Euler number ${number}`;
}

/** What is known of the function on the screen. */
export function facts(data: Sponge, spec: AlgebraSpec): Fact[] {
  const out: Fact[] = [];
  if (isSchwarz(data))
    out.push({
      title: 'Schwarz’s surface P',
      body: 'the function is a multiple of cos x + cos y + cos z, whose level surfaces are close to this minimal surface when half the torus is solid',
    });
  if (data.kind === 'character' && data.module === 0 && data.least < -spec.rank + 1e-5)
    out.push({
      title: `Least value ${valueText(data.least, data)}`,
      body: 'minus the rank: the adjoint character is never less on the whole group (Serre), and this torus already holds an element where it is attained',
    });
  return out;
}

/** Three waves of equal strength and length at right angles, besides a constant. */
function isSchwarz({ field: { axes, terms } }: Sponge): boolean {
  const waves: { p: number[]; c: number }[] = [];
  for (let i = 0; i < terms.length; i += 4) {
    const m = [0, 1, 2].map((j) => terms[i + j]);
    if (m.every((x) => x === 0)) continue;
    const p = [0, 1, 2].map((k) => m.reduce((s, x, j) => s + x * axes[3 * j + k], 0));
    waves.push({ p, c: terms[i + 3] });
  }
  const dot = (a: number[], b: number[]) => a.reduce((s, x, k) => s + x * b[k], 0);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-4 * Math.abs(b);
  return (
    waves.length === 3 &&
    waves.every(
      ({ p, c }) => near(c, waves[0].c) && near(dot(p, p), dot(waves[0].p, waves[0].p)),
    ) &&
    [0, 1, 2].every((i) => Math.abs(dot(waves[i].p, waves[(i + 1) % 3].p)) < 1e-6)
  );
}
