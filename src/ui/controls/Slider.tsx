import styles from './controls.module.css';

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  title,
}: {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  label: string;
  /** What the value controls, shown on hover. */
  title: string;
}) {
  return (
    <input
      className={styles.slider}
      type="range"
      aria-label={label}
      title={title}
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}
