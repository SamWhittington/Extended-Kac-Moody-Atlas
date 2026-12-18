import styles from './controls.module.css';

export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  title,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  label: string;
  /** What the value is, shown on hover. */
  title: string;
}) {
  return (
    <div className={styles.stepper} role="group" aria-label={label} title={title}>
      <button
        type="button"
        aria-label={`decrease ${label}`}
        title={`Decrease the ${label}`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output>{value}</output>
      <button
        type="button"
        aria-label={`increase ${label}`}
        title={`Increase the ${label}`}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
