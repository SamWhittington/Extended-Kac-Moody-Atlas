import { lazy, Suspense, useEffect, useReducer, useState, type ComponentType } from 'react';
import { specName } from '../spec';
import styles from './App.module.css';
import { useEngine } from './engine';
import { Sidebar } from './sidebar/Sidebar';
import { fromHash, reducer, toHash, type AppState, type View } from './state';
import { TopBar } from './TopBar';
import { Progress } from './views/Chrome';
import { ErrorBoundary } from './views/ErrorBoundary';
import type { ViewProps } from './views/types';

const DiskView = lazy(() => import('./views/DiskView'));

/** Views load on demand: the interface paints before the renderers arrive. */
const VIEWS: { [V in View]: ComponentType<ViewProps<AppState[V]>> } = {
  roots: lazy(() => import('./views/RootsView')),
  disk: DiskView,
  billiard: (props) => <DiskView {...props} billiard />,
  ball: lazy(() => import('./views/BallView')),
  spectrum: lazy(() => import('./views/SpectrumView')),
  quantum: lazy(() => import('./views/quantum/QuantumView')),
  honeycomb: lazy(() => import('./views/honeycomb/HoneycombView')),
  marbles: lazy(() => import('./views/marbles/MarblesView')),
  glass: lazy(() => import('./views/glass/GlassView')),
  lightcone: lazy(() => import('./views/lightcone/LightconeView')),
  modular: lazy(() => import('./views/modular/ModularView')),
  toda: lazy(() => import('./views/toda/TodaView')),
  cluster: lazy(() => import('./views/cluster/ClusterView')),
  geode: lazy(() => import('./views/geode/GeodeView')),
  enamel: lazy(() => import('./views/enamel/EnamelView')),
  knots: lazy(() => import('./views/knots/KnotsView')),
  films: lazy(() => import('./views/films/FilmsView')),
  sponge: lazy(() => import('./views/sponge/SpongeView')),
  pearls: lazy(() => import('./views/pearls/PearlsView')),
  sky: lazy(() => import('./views/sky/SkyView')),
  cosmologies: lazy(() => import('./views/cosmologies/CosmologiesView')),
  monodromy: lazy(() => import('./views/monodromy/MonodromyView')),
  landscape: lazy(() => import('./views/landscape/LandscapeView')),
  time: lazy(() => import('./views/time/TimeView')),
  lehmer: lazy(() => import('./views/lehmer/LehmerView')),
};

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
  const Shown = VIEWS[state.view] as ComponentType<ViewProps<AppState[View]>>;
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
              <Shown {...view} options={state[state.view]} />
            </Suspense>
          </ErrorBoundary>
          {info.error && <div className={styles.error}>{info.error}</div>}
        </div>
      </main>
      <div className={styles.scrim} onClick={() => setDrawer(false)} />
    </div>
  );
}
