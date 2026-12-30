import { createContext, use, useEffect, useState, type ReactNode } from 'react';
import { algebraName } from '../../ui/format';
import { fromHash, toHash } from '../../ui/state';
import { useAtlas, ViewStage } from '../../ui/ViewStage';
import { Markdown } from '../Markdown';
import type { BoxProps } from '.';
import { posterOf } from './posters';
import styles from './blocks.module.css';

/** The live picture of the page that is running: one at a time, to spare the machine. */
export const LiveContext = createContext<[string | null, (hash: string | null) => void]>([
  null,
  () => {},
]);

/** Turns the live picture around a link to another one. */
const Steer = createContext<((hash: string) => void) | null>(null);

/** A link to a picture of the atlas; in the caption of a live picture it changes that one. */
export function AtlasLink({ hash, children }: { hash: string; children: ReactNode }) {
  const steer = use(Steer);
  return steer ? (
    <button type="button" className={styles.steer} onClick={() => steer(hash)}>
      {children}
    </button>
  ) : (
    <a href={`../${hash}`} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

/** A view of the atlas in the page: a still until it is started, and then the view itself. */
export function Live({ argument: hash, tokens }: BoxProps) {
  const [live, setLive] = use(LiveContext);
  // Another object for every request, so that the same one can be made again.
  const [wanted, setWanted] = useState({ hash });
  const start = (h: string) => {
    setWanted({ hash: h });
    setLive(hash);
  };
  return (
    <figure className={styles.live}>
      {live === hash ? (
        <Running wanted={wanted} onStop={() => setLive(null)} />
      ) : (
        <button type="button" className={styles.poster} onClick={() => start(hash)}>
          <img src={posterOf(hash)} alt="" loading="lazy" width="960" height="600" />
          <span>Start the live view</span>
        </button>
      )}
      <figcaption>
        <Steer value={start}>
          <Markdown tokens={tokens} />
        </Steer>
      </figcaption>
    </figure>
  );
}

/** The button that starts a view goes, and the keyboard goes on from the view. */
const focus = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

function Running({ wanted, onStop }: { wanted: { hash: string }; onStop: () => void }) {
  const [first] = useState(wanted);
  const atlas = useAtlas(first.hash);
  const { state, dispatch } = atlas;
  const [full, setFull] = useState(false);
  useEffect(() => {
    if (wanted !== first) dispatch({ type: 'load', state: fromHash(wanted.hash) });
  }, [wanted, first, dispatch]);
  useEffect(() => {
    if (!full) return;
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && setFull(false);
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [full]);
  return (
    <div ref={focus} tabIndex={-1} className={styles.running} data-full={full}>
      <div className={styles.bar}>
        <strong>{algebraName(state.spec)}</strong>
        <a
          href={`../${toHash(state)}`}
          target="_blank"
          rel="noreferrer"
          title="The same picture in the atlas, with every algebra to choose from"
        >
          Open in the atlas ↗
        </a>
        <button
          type="button"
          title={full ? 'Back to the page (Esc)' : 'Fill the window'}
          onClick={() => setFull(!full)}
        >
          {full ? 'Smaller' : 'Larger'}
        </button>
        <button type="button" title="Stop the live view" onClick={onStop}>
          Stop
        </button>
      </div>
      <ViewStage {...atlas} />
    </div>
  );
}
