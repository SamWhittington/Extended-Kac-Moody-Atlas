import type { AlgebraSpec, Engine } from './api';
import { buildAlgebra, type Algebra } from './algebra/algebra';
import { describe } from './algebra/describe';
import { towerSpectrum } from './algebra/spectrum';
import { E_SERIES, seriesIndex, specName } from '../spec';
import { coxeterAxis } from './geometry/axis';
import { ballScene } from './geometry/ball';
import { billiard } from './geometry/billiard';
import { chamberGraph } from './geometry/chambers';
import { diskScene } from './geometry/disk';
import { rootGram } from './geometry/gram';
import { sliceMirrors } from './geometry/slice';
import { findSubgroups } from './geometry/subgroups';
import { blockTree } from './roots/blocks';
import { rootScene } from './roots/scene';
import { drum } from './geometry/drum';
import { honeycombs, honeycomb } from './geometry/honeycomb';
import { packings, packing } from './geometry/packing';
import { automaton } from './geometry/automaton';
import { rootCone } from './roots/cone';
import { theta } from './algebra/theta';
import { toda } from './algebra/toda';
import { clusterFan } from './algebra/cluster';
import { geode } from './geometry/geode';
import { enamel } from './geometry/enamel';
import { limitDimension } from './geometry/dimension';
import { knots } from './algebra/knots';
import { films } from './geometry/films';
import { sponge } from './algebra/sponge';
import { cuspGroups, pearls } from './geometry/pearls';
import { sky } from './geometry/sky';
import { cosmologies, cosmology } from './geometry/cosmology';
import { monodromy } from './geometry/monodromy';
import { landscape, valley } from './geometry/landscape';
import { complexTime } from './time/complexTime';
import { resonances } from './time/resonances';
import { blowup } from './geometry/blowup';

/** The m of E_10, the first member with entropy, whose λ is Lehmer’s number. */
const LEHMER = 10;

/** The TypeScript engine. Results are memoised per algebra and query (small LRU). */
export function createEngine(): Engine {
  const algebra = memo((_: string, spec: AlgebraSpec) => buildAlgebra(spec), 16);
  const get = (spec: AlgebraSpec): Algebra => algebra(specName(spec), spec);
  const info = memo((_: string, spec: AlgebraSpec) => describe(get(spec)), 16);
  const groups = memo(
    (_: string, spec: AlgebraSpec, size: 3 | 4) => findSubgroups(get(spec), size),
    16,
  );
  const dimension = memo(
    (_: string, spec: AlgebraSpec, roots: number[][]) => limitDimension(rootGram(get(spec), roots)),
    64,
  );
  const slope = memo(
    (_: string, spec: AlgebraSpec, roots: number[][]) =>
      landscape(rootGram(get(spec), roots), get(spec).den),
    16,
  );
  const landscapeOf = (spec: AlgebraSpec, roots: number[][]) =>
    slope(`${specName(spec)}/${roots.join(';')}`, spec, roots);
  return {
    describe: (spec) => info(specName(spec), spec),
    rootScene: (spec, query, progress) => rootScene(get(spec), query, progress),
    subgroups: (spec, size) => groups(`${specName(spec)}/${size}`, spec, size),
    diskScene: (spec, roots) => diskScene(rootGram(get(spec), roots)),
    chamberGraph: (spec, roots, query) =>
      chamberGraph(get(spec), roots, rootGram(get(spec), roots), query),
    sliceMirrors: (spec, roots, query) =>
      sliceMirrors(get(spec), roots, rootGram(get(spec), roots), query),
    ballScene: (spec, roots, query) => ballScene(rootGram(get(spec), roots), query),
    spectrum: (spec, query) => towerSpectrum(spec, query),
    blockTree: (spec, query) => blockTree(get(spec), query),
    billiard: (spec, roots, query) => billiard(get(spec), roots, rootGram(get(spec), roots), query),
    coxeterAxis: (spec, roots, query) =>
      coxeterAxis(get(spec), roots, rootGram(get(spec), roots), query),
    drum: (spec, roots, query) => drum(rootGram(get(spec), roots), query),
    honeycombs: (spec) => honeycombs(get(spec)),
    honeycomb: (spec, roots) => honeycomb(rootGram(get(spec), roots)),
    packings: (spec) => packings(get(spec)),
    packing: (spec, roots, query) => packing(get(spec), roots, query),
    automaton: (spec, roots) => automaton(rootGram(get(spec), roots)),
    rootCone: (spec, roots, query) => rootCone(rootGram(get(spec), roots), get(spec).den, query),
    theta: (spec) => theta(get(spec)),
    toda: (spec) => toda(get(spec)),
    clusterFan: (spec, roots, query) => clusterFan(rootGram(get(spec), roots), query),
    geode: (spec, roots) => geode(rootGram(get(spec), roots)),
    enamel: (spec, roots) => enamel(rootGram(get(spec), roots)),
    limitDimension: (spec, roots) => dimension(`${specName(spec)}/${roots.join(';')}`, spec, roots),
    knots: (spec, query) => knots(get(spec), query),
    films: (spec, roots, query) => films(rootGram(get(spec), roots), query),
    sponge: (spec, query) => sponge(get(spec), query),
    cuspGroups: (spec) => cuspGroups(get(spec)),
    pearls: (spec, roots) => pearls(rootGram(get(spec), roots)),
    sky: (spec, roots) => sky(rootGram(get(spec), roots), get(spec).den),
    cosmologies: (spec) => cosmologies(get(extended(spec))),
    cosmology: (spec, eras) => cosmology(get(extended(spec)), eras),
    monodromy: (spec) => monodromy(get(spec)),
    landscape: landscapeOf,
    valley: (spec, roots, couplings) => valley(landscapeOf(spec, roots), couplings),
    complexTime: (spec, query) => complexTime(get(spec), query),
    resonances: (spec) => resonances(get(spec)),
    blowup: (spec) => {
      const member = E_SERIES[(seriesIndex(spec) ?? LEHMER) - 4];
      return blowup(info(specName(member), member));
    },
  };
}

/** An algebra without a hyperbolic billiard gives way to its over-extension. */
const extended = (spec: AlgebraSpec): AlgebraSpec => (spec.ext ? spec : { ...spec, ext: 1 });

function memo<A extends unknown[], R>(f: (key: string, ...args: A) => R, size: number) {
  const cache = new Map<string, R>();
  return (key: string, ...args: A): R => {
    if (cache.has(key)) {
      const hit = cache.get(key)!;
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }
    const value = f(key, ...args);
    cache.set(key, value);
    if (cache.size > size) cache.delete(cache.keys().next().value!);
    return value;
  };
}
