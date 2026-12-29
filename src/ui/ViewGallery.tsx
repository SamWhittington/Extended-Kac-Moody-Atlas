import { useEffect, useRef, useState } from 'react';
import type { View } from './state';
import { GALLERY, pictureOf } from './gallery';
import styles from './ViewGallery.module.css';
import { ViewIcon } from './ViewIcon';

/** Four squares: the gallery itself, when none of its views is shown. */
const GRID = 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z';

/**
 * The views beyond those with a tab, in a menu by subject. The button carries the name of the
 * view when one of them is shown.
 */
export function ViewGallery({ view, onView }: { view: View; onView: (view: View) => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const shown = GALLERY.flatMap((g) => g.views).find((v) => v.view === view);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <div ref={root} className={styles.root}>
      <button
        ref={button}
        type="button"
        className={styles.button}
        data-shown={shown !== undefined}
        aria-label={shown?.label ?? 'More views'}
        aria-expanded={open}
        aria-haspopup="true"
        title={shown ? shown.title : 'Further ways to see the algebra'}
        onClick={() => setOpen(!open)}
      >
        <ViewIcon path={shown?.icon ?? GRID} />
        <span>{shown?.label ?? 'More views'}</span>
        <svg className={styles.chevron} viewBox="0 0 24 24" width="12" height="12" aria-hidden>
          <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" />
        </svg>
      </button>
      {open && (
        <div className={styles.gallery} role="group" aria-label="More views">
          {GALLERY.map(({ subject, views }) => (
            <section key={subject} aria-label={subject}>
              <h2>{subject}</h2>
              {views.map((v) => (
                <button
                  key={v.view}
                  type="button"
                  className={styles.card}
                  aria-pressed={v.view === view}
                  title={v.title}
                  onClick={() => {
                    onView(v.view);
                    setOpen(false);
                  }}
                >
                  <img src={pictureOf(v)} alt="" width="384" height="240" />
                  <strong>{v.label}</strong>
                  <span>{v.title}</span>
                </button>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
