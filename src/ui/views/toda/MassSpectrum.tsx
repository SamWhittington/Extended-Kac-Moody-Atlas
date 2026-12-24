import type { TodaModel } from '../../../engine/api';
import styles from './TodaView.module.css';
import { massName } from './text';

/** The masses as bars, over the lightest; choosing one makes its particle the drop. */
export function MassSpectrum({
  model,
  selected,
  onSelect,
}: {
  model: TodaModel;
  selected: number | null;
  onSelect: (k: number) => void;
}) {
  const { masses } = model;
  const most = masses[masses.length - 1];
  return (
    <div className={styles.masses} role="group" aria-label="Particles">
      {masses.map((m, k) => (
        <button
          key={k}
          type="button"
          aria-pressed={k === selected}
          title={`Drop the particle of mass ${massName(k)} = ${m.toFixed(4)} alone`}
          onClick={() => onSelect(k)}
        >
          <span>{massName(k)}</span>
          <i style={{ width: `${(100 * m) / most}%` }} />
          <output>{(m / masses[0]).toFixed(4)}</output>
        </button>
      ))}
    </div>
  );
}
