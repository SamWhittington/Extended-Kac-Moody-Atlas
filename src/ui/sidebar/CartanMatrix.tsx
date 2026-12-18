import type { AlgebraInfo } from '../../engine/api';
import { alpha } from '../format';
import styles from './sidebar.module.css';

export function CartanMatrix({ info }: { info: AlgebraInfo }) {
  const n = info.cartan.length;
  return (
    <div className={styles.cartanWrap}>
      <table className={styles.cartan} style={{ fontSize: n > 12 ? 10 : 11 }}>
        <thead>
          <tr>
            <th />
            {info.labels.map((l) => (
              <th key={l}>{alpha(l)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {info.cartan.map((row, i) => (
            <tr key={i}>
              <th>{alpha(info.labels[i])}</th>
              {row.map((a, j) => (
                <td key={j} data-kind={i === j ? 'diag' : a ? 'bond' : 'zero'}>
                  {a < 0 ? `−${-a}` : a}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
