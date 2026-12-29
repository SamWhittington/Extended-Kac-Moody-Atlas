import { useState, type MouseEvent, type ReactNode } from 'react';
import type { AlgebraSpec } from '../../engine/api';
import { algebraName } from '../format';
import styles from './views.module.css';

/** Floating control panel, with an account of the view on top; collapsible on small screens. */
export function Panel({
  title,
  about,
  children,
}: {
  title: string;
  about?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(() => window.innerWidth > 640);
  return (
    <div className={styles.panel} data-open={open}>
      <button
        type="button"
        className={styles.panelHead}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={open ? 'Fold the panel away' : 'Open the panel'}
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
      {open && (
        <div className={styles.panelBody}>
          {about && <About id={title}>{about}</About>}
          {children}
        </div>
      )}
    </div>
  );
}

/** What a view shows, open until the reader folds it away, which this browser remembers. */
function About({ id, children }: { id: string; children: ReactNode }) {
  const key = `km-atlas:about:${id}`;
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(key) !== 'closed';
    } catch {
      return true;
    }
  });
  // The summary's click (also Enter and Space) toggles; the native toggle event would race it.
  const toggle = (e: MouseEvent) => {
    e.preventDefault();
    setOpen(!open);
    try {
      localStorage.setItem(key, open ? 'closed' : 'open');
    } catch {
      // Storage may be blocked; the choice then lasts the session.
    }
  };
  return (
    <details className={styles.about} open={open}>
      <summary
        title={open ? 'Hide this explanation' : 'Show what this view shows'}
        onClick={toggle}
      >
        About this view
      </summary>
      {children}
    </details>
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

/** Of an algebra whose roots span less than the three dimensions that a view needs. */
export const TooFewRoots = ({ spec, missing }: { spec: AlgebraSpec; missing: string }) => (
  <Notice>
    The roots of {algebraName(spec)} span fewer than three dimensions: there is no {missing}.
  </Notice>
);

export interface Fact {
  title: string;
  body: string;
  poly?: string;
}

/** Statements a view makes from the computed data, each with a short heading. */
export function FactList({ items }: { items: Fact[] }) {
  return (
    <ul className={styles.facts}>
      {items.map((item) => (
        <li key={item.title + item.body}>
          <strong>{item.title}</strong>
          <span>{item.body}</span>
          {item.poly && <div className={styles.poly}>{item.poly}</div>}
        </li>
      ))}
    </ul>
  );
}
