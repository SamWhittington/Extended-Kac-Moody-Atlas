import type { Heading } from '../../../render/honeycomb/HoneycombRenderer';
import styles from './honeycomb.module.css';

const BUTTONS: { heading: Heading; label: string; path: string }[] = [
  { heading: 'forward', label: 'Fly forward', path: 'M12 19V5M6 11l6-6 6 6' },
  { heading: 'back', label: 'Fly back', path: 'M12 5v14M6 13l6 6 6-6' },
];

/** Buttons to fly with on a touch screen: held down, they move. */
export function FlightPad({ hold }: { hold: (heading: Heading, on: boolean) => void }) {
  return (
    <div className={styles.pad} role="group" aria-label="Flight">
      {BUTTONS.map(({ heading, label, path }) => (
        <button
          key={heading}
          type="button"
          aria-label={label}
          title={`${label} while held`}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            hold(heading, true);
          }}
          onPointerUp={() => hold(heading, false)}
          onPointerCancel={() => hold(heading, false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
            <path
              d={path}
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      ))}
    </div>
  );
}
