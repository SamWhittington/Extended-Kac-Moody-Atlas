import type { AlgebraInfo, AlgebraSpec, TowerSpectrum } from '../../engine/api';
import { algebraName, alpha, subscript } from '../format';
import { FactList, type Fact } from './Chrome';

/**
 * What Sect. 10 of the paper says of the billiard of g⁺ⁿ, computed for this algebra: the theory
 * it belongs to, the classes of walls, the periodic trajectory on the axis of w and its length
 * up the tower, and the cusp [δ] with its stabiliser.
 */
export function BilliardFacts({
  spec,
  info,
  spectrum,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo;
  spectrum: TowerSpectrum | null;
}) {
  const n = spec.ext ?? 0;
  const r = info.labels.filter((l) => Number(l) > 0).length;
  const items: Fact[] = [];
  const theory = physics(spec, r);
  if (theory) items.push(theory);

  const classes = new Set(info.orbits).size;
  items.push({
    title: `${classes} class${classes === 1 ? '' : 'es'} of walls`,
    body:
      `the Weyl orbits of real roots, the same at every level of the tower` +
      (info.parity !== null
        ? '; two have roots of the same length and no symmetry of the root system relates them'
        : ''),
  });

  const lambda = info.coxeter.spectralRadius;
  if (lambda > 1 + 1e-9) {
    const limit = spectrum?.limit;
    const plastic = limit?.minimal.join() === '1,0,-1,-1';
    items.push({
      title: `A periodic trajectory of length log λ = ${Math.log(lambda).toFixed(6)}`,
      body:
        `the axis of the Coxeter element of ${algebraName(spec)}, closed in the quotient by W` +
        (limit && Number.isFinite(limit.value)
          ? `; up the tower these lengths increase to log λ∞ = ${Math.log(limit.value).toFixed(6)}` +
            (plastic ? ', the logarithm of the plastic number, the smallest Pisot number' : '')
          : ''),
    });
  }

  const head = names(1, r);
  const tail = n >= 2 ? `, ${names(-2, -n)}` : '';
  items.push({
    title: 'The cusp [δ]',
    body:
      `the walls of ${head}, ${alpha('0')}${tail} meet at the ideal vertex [δ], whose stabiliser ` +
      `is W(${algebraName({ ...spec, ext: 0 })})${n >= 2 ? ` × W(A${subscript(n - 1)})` : ''}: ` +
      `a trajectory inside it wanders in ${r} direction${r === 1 ? '' : 's'}`,
  });

  if (spec.family === 'A' && !spec.twist && r >= 2)
    items.push({
      title: 'A loop round the tube',
      body:
        'the A_r towers (r ≥ 2) alone have a non-contractible loop in their complex of polygons, ' +
        'with holonomy p_γ in W(Âᵣ) (Prop. 4.3): see the root graph of α₁ in the Disk view',
    });
  return <FactList items={items} />;
}

/** α₁ … α₄, or α₁, α₂ for two: the simple roots from label a to label b. */
function names(a: number, b: number): string {
  const step = Math.sign(b - a) || 1;
  const count = Math.abs(b - a) + 1;
  if (count <= 2)
    return Array.from({ length: count }, (_, k) => alpha(String(a + k * step))).join(', ');
  return `${alpha(String(a))} … ${alpha(String(b))}`;
}

/** The theories whose billiards the paper names (Sects. 9 and 10). */
function physics(spec: AlgebraSpec, r: number): Fact | null {
  const { family, ext, twist } = spec;
  if (twist && ext === 1)
    return {
      title: 'A twisted over-extension',
      body:
        'the billiard of a theory whose symmetry algebra is not split: the Coxeter element has the ' +
        'spectrum of the untwisted partner, the walls and the lattice differ (Sect. 9)',
    };
  if (twist) return null;
  if (family === 'E' && spec.rank === 8 && ext === 1)
    return {
      title: 'E₁₀: eleven-dimensional supergravity',
      body: 'its billiard is the chamber of E₁₀ in hyperbolic 9-space',
    };
  if (family === 'E' && spec.rank === 8 && ext === 2)
    return {
      title: 'E₁₁: M-theory',
      body: 'the very-extended E₁₁ organises the conjectured symmetries of M-theory',
    };
  if (family === 'A' && ext === 1)
    return {
      title: `AE${subscript(r + 2)}: pure gravity in ${r + 3} dimensions`,
      body:
        r === 1
          ? 'the billiard of four-dimensional gravity near a singularity: the oscillations of Belinskii, Khalatnikov and Lifshitz'
          : `the billiard of pure gravity in D = ${r + 3} dimensions is the chamber of A${subscript(r)}⁺¹`,
    };
  return null;
}
