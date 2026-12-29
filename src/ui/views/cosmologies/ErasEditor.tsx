import { MOST_ERAS } from '../../options/cosmologies';
import styles from './cosmologies.module.css';

/** The eras in a row: each can be stepped, taken away at 1, and a new one added at the end. */
export function ErasEditor({
  eras,
  current,
  onChange,
}: {
  eras: number[];
  /** The era that the bead is in. */
  current: number;
  onChange: (eras: number[]) => void;
}) {
  const set = (i: number, a: number) => onChange(eras.map((b, j) => (i === j ? a : b)));
  return (
    <div className={styles.eras} role="group" aria-label="Eras">
      {eras.map((a, i) => (
        <div key={i} className={styles.era} data-current={i === current}>
          <button
            type="button"
            aria-label={`Lengthen era ${i + 1}`}
            title="One epoch more: one more turn about the trefoil"
            disabled={a === 9}
            onClick={() => set(i, a + 1)}
          >
            +
          </button>
          <output title={`Era ${i + 1} has ${a} epoch${a > 1 ? 's' : ''}`}>{a}</output>
          <button
            type="button"
            aria-label={a > 1 ? `Shorten era ${i + 1}` : `Remove era ${i + 1}`}
            title={a > 1 ? 'One epoch less' : 'Take this era away'}
            disabled={a === 1 && eras.length === 1}
            onClick={() => (a > 1 ? set(i, a - 1) : onChange(eras.filter((_, j) => j !== i)))}
          >
            {a > 1 || eras.length === 1 ? '−' : '×'}
          </button>
        </div>
      ))}
      {eras.length < MOST_ERAS && (
        <button
          type="button"
          className={styles.add}
          aria-label="Add an era"
          title="Add an era of one epoch"
          onClick={() => onChange([...eras, 1])}
        >
          +
        </button>
      )}
    </div>
  );
}
