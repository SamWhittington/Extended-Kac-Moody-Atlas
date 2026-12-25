import type { AlgebraInfo, AlgebraSpec, EdgeMode, RootLayout } from '../engine/api';
import { parseSpec, specName } from '../spec';
import { GEODE, GEODE_CHOICES, type GeodeOptions } from './options/geode';
import { ENAMEL, ENAMEL_CHOICES, type EnamelOptions } from './options/enamel';
import { KNOTS, KNOTS_CHOICES, type KnotsOptions } from './options/knots';
import { FILMS, FILMS_CHOICES, type FilmsOptions } from './options/films';
import { SPONGE, SPONGE_CHOICES, type SpongeOptions } from './options/sponge';
import { PEARLS, PEARLS_CHOICES, type PearlsOptions } from './options/pearls';
import { CLUSTER, CLUSTER_CHOICES, type ClusterOptions } from './options/cluster';
import { GLASS, GLASS_CHOICES, type GlassOptions } from './options/glass';
import { HONEYCOMB, HONEYCOMB_CHOICES, type HoneycombOptions } from './options/honeycomb';
import { LIGHTCONE, LIGHTCONE_CHOICES, type LightconeOptions } from './options/lightcone';
import { MARBLES, MARBLES_CHOICES, type MarblesOptions } from './options/marbles';
import { MODULAR, MODULAR_CHOICES, type ModularOptions } from './options/modular';
import { QUANTUM, QUANTUM_CHOICES, type QuantumOptions } from './options/quantum';
import { TODA, TODA_CHOICES, type TodaOptions } from './options/toda';

/** The options of the views in modules of their own (src/ui/options), by view. */
interface MoreOptions {
  quantum: QuantumOptions;
  honeycomb: HoneycombOptions;
  marbles: MarblesOptions;
  glass: GlassOptions;
  lightcone: LightconeOptions;
  modular: ModularOptions;
  toda: TodaOptions;
  cluster: ClusterOptions;
  geode: GeodeOptions;
  enamel: EnamelOptions;
  knots: KnotsOptions;
  films: FilmsOptions;
  sponge: SpongeOptions;
  pearls: PearlsOptions;
}

export type MoreView = keyof MoreOptions;
export type View = 'roots' | 'disk' | 'billiard' | 'ball' | 'spectrum' | MoreView;
export type Colouring = 'orbit' | 'depth';

export interface RootsOptions {
  layout: RootLayout;
  plane: number;
  depth: number;
  edges: EdgeMode;
  colour: Colouring;
  signed: boolean;
  prune: boolean;
  /** Fill the rank-2 cells of graph layouts. */
  cells: boolean;
  /** The tree of blocks, for the A1 towers in graph layouts. */
  blocks: boolean;
  /**
   * Nearest edges in the Coxeter plane of an extended algebra: the orbits of the simple roots
   * under the Coxeter element, in place of the roots within the reflection depth.
   */
  orbits: boolean;
  /** With those orbits: also the orbits of the roots within this reflection depth. */
  orbitDepth: number;
  /** With those orbits: draw the picture growing from the simple roots, depth by depth. */
  grow: boolean;
}

/** DiskOptions.base for the free sheet's root, after the three generators. */
export const SHEET = 3;

export interface DiskOptions {
  group: number;
  mode: 'mirrors' | 'tiling' | 'graph';
  /** The generator whose orbit the reflection graph, or the Coxeter orbit, shows. */
  base: number;
  /** Draw every mirror of the whole Weyl group that crosses the plane, within this depth. */
  all: boolean;
  depth: number;
  /** Draw the axis of the Coxeter element and the Coxeter orbit of the generator. */
  axis: boolean;
  /** Run the billiard in the chamber: from its centre at `angle` degrees, or along the axis. */
  billiard: boolean;
  start: 'centre' | 'axis';
  angle: number;
  bounces: number;
}

export interface BallOptions {
  group: number;
  depth: number;
  /** Draw the axis of the Coxeter element and the Coxeter orbit of generator `base`. */
  axis: boolean;
  base: number;
  /** Draw the mirrors one reflection depth after another. */
  grow: boolean;
}

export interface SpectrumOptions {
  /** The class of Coxeter element for the cycles of A_r: bipartite (default) or cyclic. */
  order: 'default' | 'standard';
  /** The tower is shown for n = 0 … upTo. */
  upTo: number;
}

export interface AppState extends MoreOptions {
  spec: AlgebraSpec;
  view: View;
  roots: RootsOptions;
  disk: DiskOptions;
  /** The Billiard view: the disk with its billiard always running, on its own settings. */
  billiard: DiskOptions;
  ball: BallOptions;
  spectrum: SpectrumOptions;
}

const DEFAULT_DISK: DiskOptions = {
  group: 0,
  mode: 'mirrors',
  base: 0,
  all: false,
  depth: 12,
  axis: false,
  billiard: false,
  start: 'centre',
  angle: 63,
  bounces: 40,
};

const MORE: MoreOptions = {
  quantum: QUANTUM,
  honeycomb: HONEYCOMB,
  marbles: MARBLES,
  glass: GLASS,
  lightcone: LIGHTCONE,
  modular: MODULAR,
  toda: TODA,
  cluster: CLUSTER,
  geode: GEODE,
  enamel: ENAMEL,
  knots: KNOTS,
  films: FILMS,
  sponge: SPONGE,
  pearls: PEARLS,
};

const DEFAULT_STATE: AppState = {
  ...MORE,
  spec: { family: 'E', rank: 8, ext: null },
  view: 'roots',
  roots: {
    layout: 'coxeter',
    plane: 0,
    depth: 14,
    edges: 'nearest',
    colour: 'orbit',
    signed: true,
    prune: true,
    cells: true,
    blocks: false,
    orbits: true,
    orbitDepth: 0,
    grow: false,
  },
  disk: DEFAULT_DISK,
  billiard: { ...DEFAULT_DISK, billiard: true },
  ball: { group: 0, depth: 14, axis: false, base: 0, grow: false },
  spectrum: { order: 'default', upTo: 10 },
};

export type Action =
  | { type: 'load'; state: AppState }
  | { type: 'spec'; spec: AlgebraSpec }
  | { type: 'view'; view: View }
  | { type: 'roots'; patch: Partial<RootsOptions> }
  | { type: 'disk' | 'billiard'; patch: Partial<DiskOptions> }
  | { type: 'ball'; patch: Partial<BallOptions> }
  | { type: 'spectrum'; patch: Partial<SpectrumOptions> }
  | { [V in MoreView]: { type: V; patch: Partial<MoreOptions[V]> } }[MoreView];

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'load':
      return action.state;
    case 'spec':
      return {
        ...state,
        ...firstGroup(state),
        spec: action.spec,
        roots: followDefaults(state.roots, state.spec, action.spec),
        disk: { ...state.disk, group: 0, base: 0 },
        billiard: { ...state.billiard, group: 0, base: 0 },
        ball: { ...state.ball, group: 0, base: 0 },
      };
    case 'view':
      return { ...state, view: action.view };
    case 'roots':
      return { ...state, roots: { ...state.roots, ...action.patch } };
    case 'disk':
    case 'billiard':
      return { ...state, [action.type]: { ...state[action.type], ...action.patch } };
    case 'ball':
      return { ...state, ball: { ...state.ball, ...action.patch } };
    case 'spectrum':
      return { ...state, spectrum: { ...state.spectrum, ...action.patch } };
    default:
      return { ...state, [action.type]: { ...state[action.type], ...action.patch } };
  }
}

/** The further views back on the first subgroup of their list, for an algebra with another list. */
function firstGroup(state: AppState): Partial<AppState> {
  // The cluster picked out belongs to the list too, and the pair of planes to the algebra.
  const own = ['group', 'seed', 'pair'];
  const first = (v: MoreView) =>
    Object.fromEntries(own.flatMap((k) => (k in MORE[v] ? [[k, 0]] : [])));
  const views = Object.keys(MORE) as MoreView[];
  return Object.fromEntries(views.map((v) => [v, { ...state[v], ...first(v) }]));
}

/** Root layouts the algebra supports, in display order. */
export function rootLayouts(info: AlgebraInfo): RootLayout[] {
  const out: RootLayout[] = [];
  if (info.kind === 'finite' || info.coxeter.planeAngles.length) out.push('coxeter');
  if (info.kind === 'finite' && info.cartan.length > 2) out.push('coxeter3d');
  if (info.kind === 'affine') out.push('affine3d');
  out.push('force2d', 'force');
  return out;
}

/** The edges that suit a layout: polytope or Coxeter orbits in projections, none in the levels. */
export function defaultEdges(layout: RootLayout, finite: boolean): EdgeMode {
  if (layout === 'force' || layout === 'force2d') return 'reflections';
  if (layout === 'affine3d') return 'none';
  return finite ? 'nearest' : 'coxeter';
}

/**
 * Whether the picture is of the orbits of the Coxeter element rather than of the roots within
 * the reflection depth: by choice, for the nearest edges of an extended algebra in a Coxeter
 * plane.
 */
export function orbitsChosen(o: RootsOptions, spec: AlgebraSpec): boolean {
  return orbitsOffered(o, spec) && o.orbits;
}

/** Where that choice is offered. */
export function orbitsOffered(o: RootsOptions, spec: AlgebraSpec): boolean {
  return o.layout === 'coxeter' && o.edges === 'nearest' && (spec.ext ?? 0) > 0;
}

/** The default root options for an algebra: the edges depend on whether it is finite. */
function rootDefaults(spec: AlgebraSpec): RootsOptions {
  const roots = DEFAULT_STATE.roots;
  return { ...roots, edges: defaultEdges(roots.layout, spec.ext === null) };
}

/** Edges left at the default for one algebra move to the default for the next. */
function followDefaults(o: RootsOptions, from: AlgebraSpec, to: AlgebraSpec): RootsOptions {
  const was = defaultEdges(o.layout, from.ext === null);
  return o.edges === was ? { ...o, edges: defaultEdges(o.layout, to.ext === null) } : o;
}

/**
 * The root options made valid for the algebra (layout available, plane in range). When the layout
 * is not available, edges left at its default move to the default of the one shown instead.
 */
export function validRoots(o: RootsOptions, info: AlgebraInfo): RootsOptions {
  const layouts = rootLayouts(info);
  const finite = info.kind === 'finite';
  const layout = layouts.includes(o.layout) ? o.layout : layouts[0];
  const edges =
    layout !== o.layout && o.edges === defaultEdges(o.layout, finite)
      ? defaultEdges(layout, finite)
      : o.edges;
  const planes = Math.max(1, info.coxeter.planeAngles.length);
  return { ...o, layout, plane: Math.min(o.plane, planes - 1), edges };
}

/** The default options of the view for the algebra. */
function viewDefaults(spec: AlgebraSpec, view: View): Record<string, unknown> {
  return (view === 'roots' ? rootDefaults(spec) : DEFAULT_STATE[view]) as unknown as Record<
    string,
    unknown
  >;
}

const VIEWS: View[] = [
  'roots',
  'disk',
  'billiard',
  'ball',
  'spectrum',
  ...(Object.keys(MORE) as MoreView[]),
];

/** Admissible values of the string options, so that a hand-edited URL cannot break a view. */
const CHOICES: Record<string, readonly string[]> = {
  layout: ['coxeter', 'coxeter3d', 'affine3d', 'force2d', 'force'],
  edges: ['reflections', 'nearest', 'coxeter', 'none'],
  colour: ['orbit', 'depth'],
  mode: ['mirrors', 'tiling', 'graph'],
  start: ['centre', 'axis'],
  order: ['default', 'standard'],
};

const MORE_CHOICES: Record<MoreView, Record<string, readonly string[]>> = {
  quantum: QUANTUM_CHOICES,
  honeycomb: HONEYCOMB_CHOICES,
  marbles: MARBLES_CHOICES,
  glass: GLASS_CHOICES,
  lightcone: LIGHTCONE_CHOICES,
  modular: MODULAR_CHOICES,
  toda: TODA_CHOICES,
  cluster: CLUSTER_CHOICES,
  geode: GEODE_CHOICES,
  enamel: ENAMEL_CHOICES,
  knots: KNOTS_CHOICES,
  films: FILMS_CHOICES,
  sponge: SPONGE_CHOICES,
  pearls: PEARLS_CHOICES,
};

/** Shareable state in the URL hash: #E8+1/disk?mode=tiling&group=2 (defaults omitted). */
export function toHash(s: AppState): string {
  const params = new URLSearchParams();
  const options = s[s.view] as unknown as Record<string, unknown>;
  const defaults = viewDefaults(s.spec, s.view);
  for (const [k, v] of Object.entries(options)) if (v !== defaults[k]) params.set(k, String(v));
  const query = params.toString();
  return `#${specName(s.spec)}/${s.view}${query ? `?${query}` : ''}`;
}

export function fromHash(hash: string): AppState {
  const m = /^#([^/?]+)(?:\/(\w+))?(?:\?(.*))?$/.exec(hash);
  const spec = m && parseSpec(decodeURIComponent(m[1]));
  if (!m || !spec) return DEFAULT_STATE;
  const view = VIEWS.includes(m[2] as View) ? (m[2] as View) : 'roots';
  const state: AppState = { ...DEFAULT_STATE, spec, view, roots: rootDefaults(spec) };
  const params = new URLSearchParams(m[3] ?? '');
  const defaults = viewDefaults(spec, view);
  const choices = view in MORE_CHOICES ? MORE_CHOICES[view as MoreView] : CHOICES;
  const patch: Record<string, unknown> = {};
  for (const [k, v] of params) {
    if (!(k in defaults)) continue;
    const d = defaults[k];
    if (typeof d === 'number') patch[k] = Math.max(0, Math.floor(Number(v))) || 0;
    else if (typeof d === 'boolean') patch[k] = v === 'true';
    else if (choices[k]?.includes(v)) patch[k] = v;
  }
  return { ...state, [view]: { ...defaults, ...patch } };
}
