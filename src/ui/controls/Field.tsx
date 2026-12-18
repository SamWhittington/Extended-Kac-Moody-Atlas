import type { ReactNode } from 'react';
import styles from './controls.module.css';

export function Field({
  label,
  value,
  children,
}: {
  label: string;
  value?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={styles.field}>
      <div className={styles.label}>
        <span>{label}</span>
        {value !== undefined && <span className={styles.value}>{value}</span>}
      </div>
      {children}
    </div>
  );
}
