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
const QuantumView = lazy(() => import('./views/quantum/QuantumView'));
const HoneycombView = lazy(() => import('./views/honeycomb/HoneycombView'));
const MarblesView = lazy(() => import('./views/marbles/MarblesView'));
const GlassView = lazy(() => import('./views/glass/GlassView'));
const LightconeView = lazy(() => import('./views/lightcone/LightconeView'));
const ModularView = lazy(() => import('./views/modular/ModularView'));
const TodaView = lazy(() => import('./views/toda/TodaView'));
const ClusterView = lazy(() => import('./views/cluster/ClusterView'));
const GeodeView = lazy(() => import('./views/geode/GeodeView'));
const EnamelView = lazy(() => import('./views/enamel/EnamelView'));
const KnotsView = lazy(() => import('./views/knots/KnotsView'));
const FilmsView = lazy(() => import('./views/films/FilmsView'));
const SpongeView = lazy(() => import('./views/sponge/SpongeView'));
const PearlsView = lazy(() => import('./views/pearls/PearlsView'));

export function App() {
  const [initialHash] = useState(() => window.location.hash);
  const [state, dispatch] = useReducer(reducer, initialHash, fromHash);
  const [drawer, setDrawer] = useState(false);
  const info = useEngine('info', 'describe', [state.spec]);

  // Follow the back and forward buttons. The event names the hash navigated to: by the time it
  // arrives the URL may already have been rewritten from older state. A change made before this
  // listener was attached, while the page was still starting, is caught up with first.
  useEffect(() => {
    const restore = (hash: string) => dispatch({ type: 'load', state: fromHash(hash) });
    const follow = (e: HashChangeEvent) => restore(new URL(e.newURL).hash);
    window.addEventListener('hashchange', follow);
    if (window.location.hash !== initialHash) restore(window.location.hash);
    return () => window.removeEventListener('hashchange', follow);
  }, [initialHash]);

  useEffect(() => {
    const hash = toHash(state);
    if (hash !== window.location.hash) history.replaceState(null, '', hash);
  }, [state]);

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
              {state.view === 'quantum' && <QuantumView {...view} options={state.quantum} />}
              {state.view === 'honeycomb' && <HoneycombView {...view} options={state.honeycomb} />}
              {state.view === 'marbles' && <MarblesView {...view} options={state.marbles} />}
              {state.view === 'glass' && <GlassView {...view} options={state.glass} />}
              {state.view === 'lightcone' && <LightconeView {...view} options={state.lightcone} />}
              {state.view === 'modular' && <ModularView {...view} options={state.modular} />}
              {state.view === 'toda' && <TodaView {...view} options={state.toda} />}
              {state.view === 'cluster' && <ClusterView {...view} options={state.cluster} />}
              {state.view === 'geode' && <GeodeView {...view} options={state.geode} />}
              {state.view === 'enamel' && <EnamelView {...view} options={state.enamel} />}
              {state.view === 'knots' && <KnotsView {...view} options={state.knots} />}
              {state.view === 'films' && <FilmsView {...view} options={state.films} />}
              {state.view === 'sponge' && <SpongeView {...view} options={state.sponge} />}
              {state.view === 'pearls' && <PearlsView {...view} options={state.pearls} />}
            </Suspense>
          </ErrorBoundary>
          {info.error && <div className={styles.error}>{info.error}</div>}
        </div>
      </main>
      <div className={styles.scrim} onClick={() => setDrawer(false)} />
    </div>
  );
}
