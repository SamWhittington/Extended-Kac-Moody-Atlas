import type { AlgebraInfo, AlgebraSpec, EdgeMode, RootLayout } from '../engine/api';
import { parseSpec, specName } from '../spec';

export type View = 'roots' | 'disk' | 'billiard' | 'ball' | 'spectrum';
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
}

export interface SpectrumOptions {
  /** The class of Coxeter element for the cycles of A_r: bipartite (default) or cyclic. */
  order: 'default' | 'standard';
  /** The tower is shown for n = 0 … upTo. */
  upTo: number;
}

export interface AppState {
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

const DEFAULT_STATE: AppState = {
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
  },
  disk: DEFAULT_DISK,
  billiard: { ...DEFAULT_DISK, billiard: true },
  ball: { group: 0, depth: 14, axis: false, base: 0 },
  spectrum: { order: 'default', upTo: 10 },
};

export type Action =
  | { type: 'load'; state: AppState }
  | { type: 'spec'; spec: AlgebraSpec }
  | { type: 'view'; view: View }
  | { type: 'roots'; patch: Partial<RootsOptions> }
  | { type: 'disk' | 'billiard'; patch: Partial<DiskOptions> }
  | { type: 'ball'; patch: Partial<BallOptions> }
  | { type: 'spectrum'; patch: Partial<SpectrumOptions> };

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'load':
      return action.state;
    case 'spec':
      return {
        ...state,
        spec: action.spec,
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
  }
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
export function defaultEdges(layout: RootLayout, info: AlgebraInfo): EdgeMode {
  if (layout === 'force' || layout === 'force2d') return 'reflections';
  if (layout === 'affine3d') return 'none';
  return info.kind === 'finite' ? 'nearest' : 'coxeter';
}

/** The root options made valid for the algebra (layout available, plane in range, edges allowed). */
export function validRoots(o: RootsOptions, info: AlgebraInfo): RootsOptions {
  const layouts = rootLayouts(info);
  const layout = layouts.includes(o.layout) ? o.layout : layouts[0];
  const planes = Math.max(1, info.coxeter.planeAngles.length);
  const edges =
    o.edges !== 'nearest' || info.kind === 'finite'
      ? o.edges
      : layout === 'coxeter'
        ? 'coxeter'
        : 'reflections';
  return { ...o, layout, plane: Math.min(o.plane, planes - 1), edges };
}

const VIEWS: View[] = ['roots', 'disk', 'billiard', 'ball', 'spectrum'];

/** Admissible values of the string options, so that a hand-edited URL cannot break a view. */
const CHOICES: Record<string, readonly string[]> = {
  layout: ['coxeter', 'coxeter3d', 'affine3d', 'force2d', 'force'],
  edges: ['reflections', 'nearest', 'coxeter', 'none'],
  colour: ['orbit', 'depth'],
  mode: ['mirrors', 'tiling', 'graph'],
  start: ['centre', 'axis'],
  order: ['default', 'standard'],
};

/** Shareable state in the URL hash: #E8+1/disk?mode=tiling&group=2 (defaults omitted). */
export function toHash(s: AppState): string {
  const params = new URLSearchParams();
  const options = s[s.view] as unknown as Record<string, unknown>;
  const defaults = DEFAULT_STATE[s.view] as unknown as Record<string, unknown>;
  for (const [k, v] of Object.entries(options)) if (v !== defaults[k]) params.set(k, String(v));
  const query = params.toString();
  return `#${specName(s.spec)}/${s.view}${query ? `?${query}` : ''}`;
}

export function fromHash(hash: string): AppState {
  const m = /^#([^/?]+)(?:\/(\w+))?(?:\?(.*))?$/.exec(hash);
  const spec = m && parseSpec(decodeURIComponent(m[1]));
  if (!m || !spec) return DEFAULT_STATE;
  const view = VIEWS.includes(m[2] as View) ? (m[2] as View) : 'roots';
  const state: AppState = { ...DEFAULT_STATE, spec, view };
  const params = new URLSearchParams(m[3] ?? '');
  const defaults = DEFAULT_STATE[view] as unknown as Record<string, unknown>;
  const patch: Record<string, unknown> = {};
  for (const [k, v] of params) {
    if (!(k in defaults)) continue;
    const d = defaults[k];
    if (typeof d === 'number') patch[k] = Math.max(0, Math.floor(Number(v))) || 0;
    else if (typeof d === 'boolean') patch[k] = v === 'true';
    else if (CHOICES[k]?.includes(v)) patch[k] = v;
  }
  return { ...state, [view]: { ...defaults, ...patch } };
}
