import styles from './controls.module.css';

export interface Action {
  label: string;
  /** What it does, shown on hover. */
  title: string;
  disabled?: boolean;
  onClick: () => void;
}

/** Buttons side by side. */
export function Buttons({ actions }: { actions: Action[] }) {
  return (
    <div className={styles.buttons}>
      {actions.map(({ label, ...rest }, i) => (
        <button key={i} type="button" className={styles.button} {...rest}>
          {label}
        </button>
      ))}
    </div>
  );
}
