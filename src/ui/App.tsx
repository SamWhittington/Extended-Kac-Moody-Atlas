import { lazy, Suspense, useEffect, useReducer, useState } from 'react';
import { specName } from '../spec';
import styles from './App.module.css';
import { useEngine } from './engine';
import { Sidebar } from './sidebar/Sidebar';
import { fromHash, reducer, toHash } from './state';
import { TopBar } from './TopBar';
import { Progress } from './views/Chrome';
import { ErrorBoundary } from './views/ErrorBoundary';

// Views load on demand: the interface paints before the renderers arrive.
const RootsView = lazy(() => import('./views/RootsView'));
const DiskView = lazy(() => import('./views/DiskView'));
const BallView = lazy(() => import('./views/BallView'));
const SpectrumView = lazy(() => import('./views/SpectrumView'));

export function App() {
  const [state, dispatch] = useReducer(reducer, window.location.hash, fromHash);
  const [drawer, setDrawer] = useState(false);
  const info = useEngine('info', 'describe', [state.spec]);

  useEffect(() => {
    const hash = toHash(state);
    if (hash !== window.location.hash) history.replaceState(null, '', hash);
  }, [state]);

  useEffect(() => {
    const restore = () => dispatch({ type: 'load', state: fromHash(window.location.hash) });
    window.addEventListener('hashchange', restore);
    return () => window.removeEventListener('hashchange', restore);
  }, []);

  // Views stay mounted across algebras and receive the data once it matches the selection.
  const current = info.data?.name === specName(state.spec) ? info.data : null;
  const view = { spec: state.spec, info: current, dispatch };
  return (
    <div className={styles.app} data-drawer={drawer}>
      <Sidebar
        spec={state.spec}
        info={current}
        onSpec={(spec) => dispatch({ type: 'spec', spec })}
        onClose={() => setDrawer(false)}
      />
      <main className={styles.main}>
        <TopBar
          spec={state.spec}
          info={current}
          view={state.view}
          onView={(v) => dispatch({ type: 'view', view: v })}
          onMenu={() => setDrawer(true)}
        />
        <div className={styles.stage}>
          <ErrorBoundary resetKey={`${specName(state.spec)}/${state.view}`}>
            <Suspense fallback={<Progress active fraction={null} />}>
              {state.view === 'roots' && <RootsView {...view} options={state.roots} />}
              {state.view === 'disk' && <DiskView {...view} options={state.disk} />}
              {state.view === 'billiard' && (
                <DiskView {...view} options={state.billiard} billiard />
              )}
              {state.view === 'ball' && <BallView {...view} options={state.ball} />}
              {state.view === 'spectrum' && <SpectrumView {...view} options={state.spectrum} />}
            </Suspense>
          </ErrorBoundary>
          {info.error && <div className={styles.error}>{info.error}</div>}
        </div>
      </main>
      <div className={styles.scrim} onClick={() => setDrawer(false)} />
    </div>
  );
}
