import type { AlgebraInfo, AlgebraSpec, TodaModel } from '../../../engine/api';
import { headOf } from '../../../spec';
import { algebraName, alpha, subscript } from '../../format';
import type { Fact } from '../Chrome';

/** The names of the roots in the order of the model, the dependent one last. */
export function rootLabels(t: TodaModel, info: AlgebraInfo): string[] {
  if (info.kind === 'lorentzian') return [...info.labels.map(alpha), 'β'];
  return [...Array.from({ length: t.fields }, (_, i) => alpha(String(i + 1))), alpha('0')];
}

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** What is so of the theory, from the computed data. */
export function facts(t: TodaModel, spec: AlgebraSpec): Fact[] {
  const n = spec.ext ?? 0;
  const g = algebraName(headOf(spec));
  const ratio = (k: number) => t.masses[k] / t.masses[0];
  const items: Fact[] = [];
  if (n === 0) {
    const affine = algebraName({ ...spec, ext: 0 });
    items.push({
      title: `The affine Toda theory of ${affine}`,
      body:
        spec.ext === null
          ? `with the simple roots of ${g} alone the field would run away: α₀ holds it. In one dimension of space this theory is integrable`
          : 'in one dimension of space this theory is integrable; here its waves have two',
    });
  } else {
    items.push({
      title: `A massive Lorentzian theory, from ${algebraName(spec)}`,
      body:
        `the simple roots alone give no state of rest; as Fring and Whittington (2020) do, a null root β is added, minus the sum of nᵢαᵢ` +
        (n === 1
          ? `. This is their theory (${g})₋₂`
          : `. They take this step from n = 1; here it is taken from the longer tail`),
    });
    items.push({
      title: 'The sign of time',
      body: `with the Lorentzian kinetic term one mode has m² = −${(-t.runaway!).toFixed(3)} and grows without bound. The waves here move in the same potential with every kinetic term positive; the masses are the eigenvalues of its second derivatives, as in the paper`,
    });
  }
  if (t.fields > 1 && [1, 2, 3].some((k) => k < t.fields && near(ratio(k), (1 + Math.sqrt(5)) / 2)))
    items.push({ title: 'The golden ratio', body: 'm₂/m₁ = (1 + √5)/2 = 1.618…' });
  return items;
}

export const massName = (k: number) => `m${subscript(k + 1)}`;
