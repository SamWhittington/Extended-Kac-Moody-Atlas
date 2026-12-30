import type { AlgebraInfo, AlgebraSpec } from '../engine/api';
import { algebraName, subscript } from './format';
import type { View } from './state';
import { LearnLink } from './LearnLink';
import styles from './TopBar.module.css';
import { ViewGallery } from './ViewGallery';
import { ViewIcon } from './ViewIcon';
import { TABS } from './views';

const KIND = { finite: 'finite', affine: 'affine', lorentzian: 'Lorentzian' };

/** Aliases such as E10 or E8++ in typographic form. */
const alias = (s: string) => s.replace(/(\d+)/, (d) => subscript(d)).replace(/\+/g, '⁺');

export function TopBar({
  spec,
  info,
  view,
  onView,
  onMenu,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo | null;
  view: View;
  onView: (view: View) => void;
  onMenu: () => void;
}) {
  return (
    <header className={styles.bar}>
      <button
        type="button"
        className={styles.menu}
        aria-label="Open menu"
        title="Choose the algebra"
        onClick={onMenu}
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
      </button>
      <div className={styles.title}>
        <h1>{algebraName(spec)}</h1>
        {info?.aliases.map((a) => (
          <span key={a} className={styles.alias}>
            {alias(a)}
          </span>
        ))}
        {info && <span className={styles.kind}>{KIND[info.kind]}</span>}
      </div>
      <div className={styles.learn}>
        <LearnLink />
      </div>
      <nav className={styles.tabs} aria-label="Views">
        {TABS.map(({ view: v, label, title, icon }) => (
          <button
            key={v}
            type="button"
            aria-label={label}
            aria-pressed={v === view}
            onClick={() => onView(v)}
            title={title}
          >
            <ViewIcon path={icon} />
            <span>{label}</span>
          </button>
        ))}
        <ViewGallery view={view} onView={onView} />
      </nav>
    </header>
  );
}
