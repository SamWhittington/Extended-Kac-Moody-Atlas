import type { AlgebraSpec, ThetaTables } from '../../../engine/api';
import { headOf } from '../../../spec';
import { algebraName, count, subscript, superscript } from '../../format';
import type { Fact } from '../Chrome';

/** The lattice as a sum of simply laced ones: 'E₈', 'A₁⁵', 'A₂ ⊕ A₂(3)'. */
export const latticeName = (t: ThetaTables): string =>
  t.factors
    .map(({ type, power, scale }) => {
      const name = `${type[0]}${subscript(type.slice(1))}${scale > 1 ? `(${scale})` : ''}`;
      return power > 1 ? `${name}${superscript(power)}` : name;
    })
    .join(' ⊕ ');

/** The first terms of a power series: '1 + 240q + 2160q² + …'. */
export function expansion(coefficients: number[], shown = 4): string {
  const terms: string[] = [];
  coefficients.forEach((c, n) => {
    if (!c || terms.length >= shown) return;
    terms.push(n === 0 ? count(c) : `${c === 1 ? '' : count(c)}q${n > 1 ? superscript(n) : ''}`);
  });
  return `${terms.join(' + ')} + …`;
}

/** The power of q at which Θ/η^rank begins: '−1/3'. */
export function leadingPower(rank: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(rank, 24);
  return `−${rank / g}${g === 24 ? '' : `/${24 / g}`}`;
}

const weight = (t: ThetaTables) => (t.rank % 2 ? `${t.rank}/2` : String(t.rank / 2));

/** What is so of the function on the screen, from the computed data. */
export function facts(t: ThetaTables, spec: AlgebraSpec, character: boolean): Fact[] {
  const g = algebraName(headOf(spec));
  const n = spec.ext ?? 0;
  const whole = `Q(${g})${n >= 2 ? ` ⊕ A${subscript(n - 1)}` : ''}`;
  const items: Fact[] = [
    {
      title: `The lattice ${whole}`,
      body:
        (n >= 1 ? 'the positive definite part of the root lattice' : 'the root lattice of g') +
        (t.scale > 1
          ? `, its form multiplied by ${t.scale} so that every norm is even: ${latticeName(t)}`
          : n === 0
            ? ''
            : `: ${latticeName(t)}`),
    },
  ];
  if (!character) {
    items.push({
      title: `Weight ${weight(t)}, level ${t.level}`,
      body: `a modular form for ${t.level === 1 ? 'the whole of SL₂(ℤ)' : `Γ₀(${t.level})`}`,
    });
    const only = t.factors.length === 1 ? t.factors[0] : null;
    if (only?.type === 'E8' && only.power === 1)
      items.push({
        title: 'The Eisenstein series E₄',
        body: 'the only form of weight 4 and level 1',
      });
    if (only?.type === 'A1')
      items.push({
        title: only.power > 1 ? `Sums of ${only.power} squares` : 'Jacobi’s θ₃(2τ)',
        body:
          only.power > 1
            ? `Θ = θ₃(2τ)${superscript(only.power)}: the coefficient of qⁿ is the number of ways to write n so`
            : 'the sum of q^(m²) over the integers m',
      });
    items.push(
      only?.type === 'A1'
        ? { title: 'No zeros', body: 'Θ vanishes only at a cusp, on the rim' }
        : {
            title: `Zeros: ${fraction(t.zeros)}`,
            body: `weight · index / 12, counted on the modular curve X₀(${t.level}) with its cusps and elliptic points`,
          },
    );
    return items;
  }
  const basic = !spec.twist && 'ADE'.includes(spec.family) && n <= 1;
  items.push({
    title: basic ? 'A character' : 'A partition function',
    body: basic
      ? `of the basic representation of ${algebraName({ ...spec, ext: 0 })}, on which the coefficient of q is the dimension of ${g}`
      : `of ${t.rank} chiral bosons on this lattice`,
  });
  items.push({
    title: 'Weight 0',
    body: `Θ divided by η${t.rank > 1 ? superscript(t.rank) : ''}, which has no zeros: they are those of Θ`,
  });
  if (basic && spec.family === 'E' && spec.rank === 8)
    items.push({ title: 'The cube root of j', body: 'χ³ = j, Klein’s invariant: χ(i) = 12' });
  return items;
}

/** A multiple of 1/24 as a fraction. */
function fraction(x: number): string {
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const top = Math.round(24 * x);
  const g = gcd(top, 24);
  return g === 24 ? String(top / 24) : `${top / g}/${24 / g}`;
}
