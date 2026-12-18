import type { AlgebraInfo, AlgebraSpec } from '../../engine/api';
import { parseSpec } from '../../spec';
import { algebraName, alpha, count, int, subscript } from '../format';
import styles from './sidebar.module.css';

const KIND = { finite: 'Finite', affine: 'Affine', lorentzian: 'Lorentzian' };

export function Facts({ info }: { info: AlgebraInfo }) {
  const [p, q, z] = info.signature;
  const { coxeter, finite } = info;
  const rows: [string, string][] = [
    ['Class', KIND[info.kind]],
    ['Simple roots', String(info.cartan.length)],
    ['Signature', z ? `(${p}, ${q}, ${z})` : `(${p}, ${q})`],
    ['det B', info.determinant.replace('-', '−')],
    // The spec of the data shown (the selection may already have moved on).
    ...latticeRows(info, parseSpec(info.name)!),
  ];
  if (finite) {
    rows.push(
      ['Positive roots', count(finite.positiveRoots)],
      ['Dimension', count(finite.dimension)],
      ['Coxeter number', String(finite.coxeterNumber)],
    );
  } else {
    rows.push(['Spectral radius ρ(w)', coxeter.spectralRadius.toFixed(9)]);
  }
  const order = coxeter.order.map((i) => alpha(info.labels[i]).replace('α', 's')).join(' ');
  return (
    <div className={styles.facts}>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.poly}>
        <div className={styles.polyLabel}>
          Coxeter polynomial{' '}
          <span title={`w = ${order}`}>
            {coxeter.bipartite ? 'bipartite w' : 'w in basis order'}
          </span>
        </div>
        <code>{coxeter.factorisation}</code>
      </div>
    </div>
  );
}

/**
 * The root lattice (Sect. 3): Q(g) ⊕ Π¹·¹ ⊕ Aₙ₋₁ (as checked by the engine), det A = −n det A(g),
 * and the discriminant group L^∗/L for integral Gram forms.
 */
function latticeRows(info: AlgebraInfo, spec: AlgebraSpec): [string, string][] {
  const l = info.lattice;
  const n = spec.ext;
  const g = algebraName({ ...spec, ext: null });
  const rows: [string, string][] = [];
  if (n === null) rows.push(['Root lattice', `Q(${g})`]);
  else if (n === 0) rows.push(['Root lattice', `Q(${g}) ⊕ ℤδ`]);
  else if (l.split)
    rows.push(['Root lattice', `Q(${g}) ⊕ Π¹·¹${n >= 2 ? ` ⊕ A${subscript(n - 1)}` : ''}`]);
  rows.push([
    'det A',
    n !== null && n >= 1
      ? `${int(l.cartanDeterminant)} = ${int(-n)} · det A(${g})`
      : int(l.cartanDeterminant),
  ]);
  if (l.discriminant)
    rows.push([
      'L*/L',
      l.discriminant.length
        ? l.discriminant.map((d) => `ℤ/${d}`).join(' ⊕ ')
        : 'trivial (unimodular)',
    ]);
  return rows;
}
