import type { AlgebraInfo } from '../../engine/api';
import { alpha, count } from '../format';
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
