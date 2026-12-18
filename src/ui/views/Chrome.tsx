import { useState, type ReactNode } from 'react';
import styles from './views.module.css';

/** Floating control panel; collapsible on small screens. */
export function Panel({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(() => window.innerWidth > 640);
  return (
    <div className={styles.panel} data-open={open}>
      <button
        type="button"
        className={styles.panelHead}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {open && <div className={styles.panelBody}>{children}</div>}
    </div>
  );
}

export function Status({ children }: { children: ReactNode }) {
  return <div className={styles.status}>{children}</div>;
}

export function Hints({ children }: { children: ReactNode }) {
  return <div className={styles.hints}>{children}</div>;
}

/** Thin bar along the top while a computation runs; indeterminate without a fraction. */
export function Progress({ active, fraction }: { active: boolean; fraction: number | null }) {
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label="Computing"
      aria-hidden={!active}
      aria-valuenow={fraction === null ? undefined : Math.round(100 * fraction)}
      data-active={active}
      data-indeterminate={fraction === null}
    >
      <div style={fraction === null ? undefined : { transform: `scaleX(${fraction})` }} />
    </div>
  );
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'error';
  children: ReactNode;
}) {
  return (
    <div className={styles.notice} data-tone={tone}>
      {children}
    </div>
  );
}
