import type { AlgebraInfo, AlgebraSpec } from '../engine/api';
import { algebraName, subscript } from './format';
import type { View } from './state';
import styles from './TopBar.module.css';

const VIEWS: { view: View; label: string; title: string; icon: string }[] = [
  {
    view: 'roots',
    label: 'Root system',
    title: 'The real roots, projected or as their reflection graph',
    icon: 'M12 3v18M4 7.5l16 9M4 16.5l16-9',
  },
  {
    view: 'disk',
    label: 'Poincaré disk',
    title: 'Reflection groups of three roots acting on the hyperbolic plane (Sect. 8)',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.5 9.5c5 1 12 1 17 0M6 18c2-4 10-4 12 0',
  },
  {
    view: 'ball',
    label: 'Poincaré ball',
    title: 'Reflection groups of four roots acting on hyperbolic 3-space (Sect. 8.2)',
    icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12c0 2.5 4 4.5 9 4.5s9-2 9-4.5M12 3c-2.5 2-3.5 5.5-3.5 9s1 7 3.5 9',
  },
  {
    view: 'billiard',
    label: 'Billiard',
    title: 'The cosmological billiard: a ball bouncing in a Weyl chamber (Sect. 10)',
    icon: 'M4 19L12 4l8 15zM7 13l6 3l-4-8M7 13h.01',
  },
  {
    view: 'spectrum',
    label: 'Spectrum',
    title: 'The eigenvalues of the Coxeter element along the tower (Sects. 5 and 6)',
    icon: 'M3 12h18M12 3v18M17 12a5 5 0 1 1-10 0a5 5 0 1 1 10 0M20.5 12h.01M8.6 12h.01',
  },
];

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
      <nav className={styles.tabs} aria-label="Views">
        {VIEWS.map(({ view: v, label, title, icon }) => (
          <button
            key={v}
            type="button"
            aria-pressed={v === view}
            onClick={() => onView(v)}
            title={title}
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d={icon} />
            </svg>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </header>
  );
}
