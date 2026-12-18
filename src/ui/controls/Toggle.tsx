import styles from './controls.module.css';

export function Toggle({
  label,
  checked,
  onChange,
  disabled = false,
  title,
}: {
  label: string;
  checked: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
  /** Explains the option, or why it is unavailable, on hover. */
  title: string;
}) {
  return (
    <label className={styles.toggle} data-disabled={disabled} title={title}>
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked && !disabled}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className={styles.switch} aria-hidden />
    </label>
  );
}
