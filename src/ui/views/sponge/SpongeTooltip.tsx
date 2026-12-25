import type { Sponge } from '../../../engine/api';
import type { SpongeHover } from '../../../render/sponge/SpongeRenderer';
import { fieldAt } from '../../../render/sponge/trace';
import styles from '../views.module.css';
import { rootLabels, valueText } from './text';

/** The value of the function under the pointer, and the element of the torus: its three angles. */
export function SpongeTooltip({
  hover,
  data,
  second,
}: {
  hover: SpongeHover;
  data: Sponge;
  /** The name of the function that colours the walls. */
  second: string;
}) {
  const { at, x, y, width } = hover;
  const f = data.kind === 'character' ? 'χ' : 'Θ';
  const turns = [0, 1, 2].map((s) => {
    const angle = at.reduce((sum, v, k) => sum + v * data.roots[3 * s + k], 0) / (2 * Math.PI);
    return (((angle % 1) + 1.0005) % 1).toFixed(2);
  });
  const flip = x > width - 620;
  return (
    <div
      className={styles.tooltip}
      style={flip ? { right: width - x + 16, top: y + 16 } : { left: x + 16, top: y + 16 }}
    >
      <b>
        {f} = {valueText(fieldAt(data.field, at).value)}
      </b>
      <span>
        {rootLabels(data.slices[data.slice]).join(', ')} turn by {turns.join(', ')}
        <br />
        {second} = {valueText(fieldAt(data.second.field, at).value)}
      </span>
    </div>
  );
}
