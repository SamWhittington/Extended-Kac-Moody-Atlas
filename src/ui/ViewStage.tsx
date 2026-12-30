import { lazy, Suspense, useReducer, type ComponentType, type Dispatch } from 'react';
import type { AlgebraInfo } from '../engine/api';
import { specName } from '../spec';
import { useEngine } from './engine';
import { fromHash, reducer, type Action, type AppState, type View } from './state';
import { Progress } from './views/Chrome';
import { ErrorBoundary } from './views/ErrorBoundary';
import type { ViewProps } from './views/types';
import styles from './ViewStage.module.css';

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

export interface Atlas {
  state: AppState;
  dispatch: Dispatch<Action>;
  /** Data of the selected algebra; null while it loads, when the views keep the last picture. */
  info: AlgebraInfo | null;
  error: string | null;
}

/** The state of an atlas that opens on the picture of a hash. */
export function useAtlas(hash: string): Atlas {
  const [state, dispatch] = useReducer(reducer, hash, fromHash);
  const { data, error } = useEngine('info', 'describe', [state.spec]);
  return { state, dispatch, info: data?.name === specName(state.spec) ? data : null, error };
}

/** The picture of that state with its panel: the main part of the atlas, or a figure of the guide. */
export function ViewStage({ state, dispatch, info, error }: Atlas) {
  const Shown = VIEWS[state.view] as ComponentType<ViewProps<AppState[View]>>;
  return (
    <div className={styles.stage}>
      <ErrorBoundary resetKey={`${specName(state.spec)}/${state.view}`}>
        <Suspense fallback={<Progress active fraction={null} />}>
          <Shown spec={state.spec} info={info} dispatch={dispatch} options={state[state.view]} />
        </Suspense>
      </ErrorBoundary>
      {error && <div className={styles.error}>{error}</div>}
    </div>
  );
}
