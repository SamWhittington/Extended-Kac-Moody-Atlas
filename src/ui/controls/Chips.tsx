import styles from './controls.module.css';
import type { Option } from './Segmented';

/** Small buttons in as many rows as they need, any number of them pressed. */
export function Chips<T extends string | number>({
  options,
  chosen,
  onChoose,
  label,
}: {
  options: Option<T>[];
  chosen: T[];
  onChoose: (value: T) => void;
  label: string;
}) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={chosen.includes(o.value)}
          title={o.title}
          disabled={o.disabled}
          onClick={() => onChoose(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
