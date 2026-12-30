import { useEffect, useState } from 'react';
import styles from './App.module.css';
import { Sidebar } from './sidebar/Sidebar';
import { fromHash, toHash } from './state';
import { TopBar } from './TopBar';
import { useAtlas, ViewStage } from './ViewStage';

export function App() {
  const [initialHash] = useState(() => window.location.hash);
  const atlas = useAtlas(initialHash);
  const { state, dispatch, info } = atlas;
  const [drawer, setDrawer] = useState(false);

  // Follow the back and forward buttons. The event names the hash navigated to: by the time it
  // arrives the URL may already have been rewritten from older state. A change made before this
  // listener was attached, while the page was still starting, is caught up with first.
  useEffect(() => {
    const restore = (hash: string) => dispatch({ type: 'load', state: fromHash(hash) });
    const follow = (e: HashChangeEvent) => restore(new URL(e.newURL).hash);
    window.addEventListener('hashchange', follow);
    if (window.location.hash !== initialHash) restore(window.location.hash);
    return () => window.removeEventListener('hashchange', follow);
  }, [initialHash, dispatch]);

  useEffect(() => {
    const hash = toHash(state);
    if (hash !== window.location.hash) history.replaceState(null, '', hash);
  }, [state]);

  return (
    <div className={styles.app} data-drawer={drawer}>
      <Sidebar
        spec={state.spec}
        info={info}
        onSpec={(spec) => dispatch({ type: 'spec', spec })}
        onClose={() => setDrawer(false)}
      />
      <main className={styles.main}>
        <TopBar
          spec={state.spec}
          info={info}
          view={state.view}
          onView={(v) => dispatch({ type: 'view', view: v })}
          onMenu={() => setDrawer(true)}
        />
        <ViewStage {...atlas} />
      </main>
      <div className={styles.scrim} onClick={() => setDrawer(false)} />
    </div>
  );
}
