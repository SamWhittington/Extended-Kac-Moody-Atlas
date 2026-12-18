import type { AlgebraInfo } from '../../engine/api';
import { DEPTH_RAMP, orbitColour } from '../../theme';
import { alpha } from '../format';
import styles from './views.module.css';

/** Weyl orbits of the simple roots, each named by its members. */
export function OrbitLegend({ info, orbits }: { info: AlgebraInfo; orbits?: number[] }) {
  const shown = new Set(orbits ?? info.orbits);
  const groups = [...new Set(info.orbits)].filter((o) => shown.has(o));
  return (
    <div className={styles.legend}>
      {groups.map((o) => (
        <span key={o}>
          <i style={{ background: orbitColour(o) }} />
          W·{'{'}
          {abbreviate(info.labels.filter((_, i) => info.orbits[i] === o).map(alpha))}
          {'}'}
        </span>
      ))}
    </div>
  );
}

/** α₁, α₂, …, α₋₁₀ for long lists. */
function abbreviate(names: string[]): string {
  return (names.length > 5 ? [names[0], names[1], '…', names.at(-1)!] : names).join(', ');
}

export function DepthLegend({ max }: { max: number }) {
  return (
    <div className={styles.legend}>
      <span>
        depth 0
        <i
          className={styles.ramp}
          style={{ background: `linear-gradient(90deg, ${DEPTH_RAMP.join(', ')})` }}
        />
        {max}
      </span>
    </div>
  );
}
