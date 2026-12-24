import type { AlgebraInfo, RootCone, Subgroup } from '../../../engine/api';
import type { ConeHover } from '../../../render/lightcone/LightconeRenderer';
import { count, normLabel, rootString } from '../../format';
import styles from '../views.module.css';

/** The root under the pointer in the simple roots of the algebra, its norm and multiplicity. */
export function ConeTooltip({
  hover,
  cone,
  info,
  group,
}: {
  hover: ConeHover;
  cone: RootCone;
  info: AlgebraInfo;
  group: Subgroup;
}) {
  const r = hover.index;
  const c = cone.coords.subarray(3 * r, 3 * r + 3);
  const sign = hover.negative ? -1 : 1;
  const root = info.labels.map((_, i) =>
    group.roots.reduce((s, beta, k) => s + sign * c[k] * beta[i], 0),
  );
  const norm = cone.norms[r];
  const kind = norm > 0 ? 'real' : norm === 0 ? 'null' : 'imaginary';
  const flip = hover.x > hover.width - 620;
  return (
    <div
      className={styles.tooltip}
      style={
        flip
          ? { right: hover.width - hover.x + 14, top: hover.y + 14 }
          : { left: hover.x + 14, top: hover.y + 14 }
      }
    >
      <b>{rootString(root, info.labels)}</b>
      <span>
        {kind} · (β, β) = {norm < 0 ? '−' : ''}
        {normLabel(Math.abs(norm))} · height {c[0] + c[1] + c[2]} · multiplicity{' '}
        {count(cone.mult[r])}
      </span>
    </div>
  );
}
