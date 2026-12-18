import { useEffect, useMemo, useState } from 'react';
import type { AlgebraInfo, Billiard, ChamberGraph, CoxeterAxis, Subgroup } from '../../engine/api';
import { DiskRenderer } from '../../render/disk/DiskRenderer';
import type { Hover } from '../../render/roots/RootsRenderer';
import { specName } from '../../spec';
import { orbitColour } from '../../theme';
import { useEngine } from '../engine';
import { algebraName, count, int, rootString } from '../format';
import { SHEET, type DiskOptions } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { DiskPanel, sliceUnavailable } from './DiskPanel';
import { OrbitLegend } from './Legend';
import { RootTooltip } from './RootTooltip';
import type { ViewProps } from './types';
import { useRenderer } from './useRenderer';
import styles from './views.module.css';
import { generatorNames, representative, rootNames } from './words';

const SPACE = {
  hyperbolic: 'the hyperbolic plane',
  euclidean: 'the Euclidean plane',
  spherical: 'the sphere',
};

/** The data of a query only if it was computed for the given generators (it follows the scene). */
const same = (a: unknown[] | null, b: unknown[] | null) =>
  a !== null && b !== null && JSON.stringify(a.slice(0, 2)) === JSON.stringify(b.slice(0, 2));

export default function DiskView({ spec, info, options, dispatch }: ViewProps<DiskOptions>) {
  const [hover, setHover] = useState<Hover | null>(null);
  const [host, renderer] = useRenderer((el) => new DiskRenderer(el, setHover));
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'diskScene', group ? [spec, group.roots] : null);

  // Every mirror of W through the plane: finite root systems whole, otherwise within the depth.
  const all = options.all && group && info && !sliceUnavailable(group, info);
  const depth = info?.kind === 'finite' ? Infinity : options.depth;
  const slice = useEngine(
    'scene',
    'sliceMirrors',
    all ? [spec, group.roots, { depth: Math.min(depth, 999) }] : null,
  );
  const further = all && same(slice.args, scene.args) ? slice.data : null;

  // The reflection graph of one orbit (Fig. 2a).
  // The orbit of a generator, or of the free sheet's root under the affine Weyl group.
  const sheet = options.base === SHEET && group?.sheet ? group.sheet : null;
  const base = group && !sheet ? representative(group.coxeter, options.base) : 0;
  const wantGraph = options.mode === 'graph' && group;
  const graph = useEngine(
    'scene',
    'chamberGraph',
    wantGraph
      ? [spec, group.roots, { base, ...(sheet ? { root: sheet } : {}), depth: options.depth }]
      : null,
  );
  const drawn = wantGraph && same(graph.args, scene.args) ? graph.data : null;
  const orbit = sheet
    ? VERMILION
    : group && graph.args
      ? orbitColour(group.orbits[graph.args[2].base])
      : '#fff';
  const beta = sheet ? 'β' : group && info ? rootNames(group, info)[base] : '';
  // The winding cycle of A2 (Prop. 5), in the orbit of α1 under W(Â2).
  const winding = useMemo(
    () =>
      drawn && info?.winding && !sheet && isAffineA2(group, info)
        ? path(info.winding, drawn)
        : null,
    [drawn, info, sheet, group],
  );

  // The axis of the Coxeter element and the Coxeter orbit of a generator (Sect. 6.5).
  const wantAxis = options.axis && group?.geometry === 'hyperbolic';
  const axisBase = options.mode === 'graph' ? base : Math.min(options.base, 2);
  const axis = useEngine(
    'scene',
    'coxeterAxis',
    wantAxis ? [spec, group.roots, { base: axisBase, steps: AXIS_STEPS }] : null,
  );
  const shownAxis = wantAxis && same(axis.args, scene.args) ? axis.data : null;
  // The billiard in the chamber (Sect. 10).
  const wantBilliard = options.billiard && group?.geometry === 'hyperbolic';
  const billiard = useEngine(
    'scene',
    'billiard',
    wantBilliard
      ? [
          spec,
          group.roots,
          {
            start: options.start,
            angle: (options.angle * Math.PI) / 180,
            bounces: Math.min(Math.max(options.bounces, 1), MAX_BOUNCES),
            base,
          },
        ]
      : null,
  );
  const shownBilliard = wantBilliard && same(billiard.args, scene.args) ? billiard.data : null;
  const walk = useMemo(
    () => (shownBilliard && drawn ? walkInGraph(shownBilliard, drawn) : []),
    [shownBilliard, drawn],
  );

  const rings = useMemo(
    () => (shownAxis && drawn ? orbitInGraph(shownAxis, drawn) : []),
    [shownAxis, drawn],
  );

  useEffect(() => {
    if (renderer && scene.data) renderer.show(scene.data);
  }, [renderer, scene.data]);
  useEffect(() => renderer?.setFurtherMirrors(further), [renderer, further]);
  useEffect(() => renderer?.showGraph(drawn, orbit), [renderer, drawn, orbit]);
  useEffect(() => renderer?.showPath(winding), [renderer, winding]);
  useEffect(
    () =>
      renderer?.showAxis(
        shownAxis,
        rings.map((r) => r.at),
      ),
    [renderer, shownAxis, rings],
  );
  useEffect(() => renderer?.showBilliard(shownBilliard, walk), [renderer, shownBilliard, walk]);
  useEffect(() => renderer?.setMode(options.mode), [renderer, options.mode]);

  const queries = [groups, scene, slice, graph, axis, billiard];
  const loading = queries.some((q) => q.loading);
  const error = queries.find((q) => q.error)?.error;
  return (
    <>
      <div ref={host} className={styles.host} />
      <Progress active={loading} fraction={null} />
      {info && list && list.length > 0 && (
        <DiskPanel
          spec={spec}
          info={info}
          groups={list}
          index={index}
          options={options}
          onChange={(patch) => dispatch({ type: 'disk', patch })}
        />
      )}
      {info && group && (
        <Status>
          <OrbitLegend info={info} orbits={group.orbits} />
          <span>
            W{coxeterSymbol(group.cartan)} acting on {SPACE[group.geometry]}
          </span>
          {further && (
            <span>{furtherText(further.total, further.count, algebraName(spec), depth)}</span>
          )}
          {drawn && (
            <span>
              {count(drawn.count)} roots within distance {drawn.depthReached} of {beta} ·{' '}
              {count(drawn.cells.m.length)} cells
            </span>
          )}
          {drawn && sheet && info && (
            <span>
              Free orbit (Prop. 4) of β = {rootString(sheet, info.labels)}, level{' '}
              {sheet[info.labels.indexOf('-1')]}: the tiling {tiling(group.coxeter)}
            </span>
          )}
          {winding && <span>Vermilion: the winding cycle (Prop. 5), once round the tube</span>}
          {shownAxis && info && (
            <span>
              w = {shownAxis.order.map((i) => generatorNames(group, info)[i]).join('')} glides along
              its axis by log λ = {Math.log(shownAxis.lambda).toFixed(4)}
            </span>
          )}
          {shownAxis && info && (
            <span>{orbitText(shownAxis, rings, rootNames(group, info)[axisBase])}</span>
          )}
          {shownBilliard &&
            info &&
            billiardText(shownBilliard, generatorNames(group, info), walk.length).map((line) => (
              <span key={line}>{line}</span>
            ))}
        </Status>
      )}
      <Hints>Drag to move · Shift-drag to rotate · Scroll to zoom · Double-click to reset</Hints>
      {hover && drawn && info && group && (
        <RootTooltip hover={hover} graph={drawn} beta={beta} info={info} group={group} />
      )}
      {list && list.length === 0 && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle group.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

const MAX_BOUNCES = 200;
const VERMILION = '#f2805a';

/** The vertex configuration of the omnitruncated tiling: 2m for each pair, e.g. 4.6.12. */
function tiling(coxeter: number[][]): string {
  return [coxeter[0][1], coxeter[0][2], coxeter[1][2]]
    .map((m) => 2 * m)
    .sort((a, b) => a - b)
    .join('.');
}

/** The standard subgroup W(Â2) = ⟨s1, s2, s0⟩ of an A2 tower. */
function isAffineA2(group: Subgroup | null, info: AlgebraInfo): boolean {
  return !!group?.standard && group.geometry === 'euclidean' && info.winding?.length === 6;
}

/** The positions of a walk's roots in the graph, and its steps between adjacent chambers. */
function path(
  walk: number[][],
  graph: ChamberGraph,
): { segments: number[][][]; rings: number[][] } | null {
  const n = graph.size;
  const where = new Map(
    Array.from({ length: graph.count }, (_, v) => [
      graph.coords.subarray(v * n, (v + 1) * n).join(),
      v,
    ]),
  );
  const at = walk.map((x) => where.get(x.join()));
  if (at.some((v) => v === undefined)) return null;
  const edge = new Set<string>();
  for (let e = 0; e < graph.edges.length; e += 2)
    edge
      .add(`${graph.edges[e]},${graph.edges[e + 1]}`)
      .add(`${graph.edges[e + 1]},${graph.edges[e]}`);
  const pos = (v: number) => Array.from(graph.positions.subarray(3 * v, 3 * v + 3));
  const segments = at.flatMap((v, k) => {
    const u = at[(k + 1) % at.length]!;
    return edge.has(`${v},${u}`) ? [[pos(v!), pos(u)]] : [];
  });
  return { segments, rings: at.map((v) => pos(v!)) };
}

/** Positions in the graph of the roots w_k⁻¹ β of the billiard's walk, while it stays there. */
function walkInGraph(b: Billiard, graph: ChamberGraph): number[][] {
  const n = graph.size;
  const where = new Map(
    Array.from({ length: graph.count }, (_, v) => [
      graph.coords.subarray(v * n, (v + 1) * n).join(),
      v,
    ]),
  );
  const out: number[][] = [];
  for (let k = 0; k * n < b.roots.length; k++) {
    const v = where.get(b.roots.subarray(k * n, (k + 1) * n).join());
    if (v === undefined) break;
    const at = Array.from(graph.positions.subarray(3 * v, 3 * v + 3));
    if (!out.length || out.at(-1)!.some((x, i) => x !== at[i])) out.push(at);
  }
  return out;
}

/**
 * The billiard in words: the bounces as a word in the generators, split into eras for the
 * modular chamber; how the run ended; the BKL parameter as a continued fraction, which counts
 * the turns across the Farey tessellation (Series); the walk in the graph.
 */
function billiardText(b: Billiard, names: string[], walked: number): string[] {
  const walls = Array.from(b.walls);
  const shown = 24;
  const m = b.modular;
  const word = walls
    .slice(0, shown)
    .map((w) => (m && w === m.third ? ` · ${names[w]} · ` : names[w]))
    .join('');
  const count = `${walls.length} bounce${walls.length === 1 ? '' : 's'}`;
  const lines = [`${count}: ${word}${walls.length > shown ? '…' : ''}`];
  if (b.end) lines.push(STOPS[b.end]);
  const first = m ? walls.indexOf(m.farey) : -1;
  if (m && first >= 0) {
    const u = Math.abs(m.u[first]);
    lines.push(
      `u = ${u.toFixed(4)} = ${continuedFraction(u)}: its turns across the Farey tessellation`,
    );
  }
  if (walked > 1) lines.push(`The roots wₖ⁻¹β walk ${walked} roots of the graph`);
  return lines;
}

const STOPS = {
  infinity: 'Then it leaves the table through its arc at infinity',
  cusp: 'Then it runs straight into a cusp',
  corner: 'Then it runs into a corner of angle π/m with m odd, where reflection is not defined',
};

/** [a0; a1, a2, …] to a few terms. */
function continuedFraction(x: number, terms = 5): string {
  const digits: number[] = [];
  for (let i = 0; i < terms; i++) {
    const a = Math.floor(x);
    digits.push(a);
    if (x - a < 1e-9) break;
    x = 1 / (x - a);
  }
  return `[${digits[0]}; ${digits.slice(1).join(', ')}, …]`;
}

/** Mirrors of w^k β for k = −AXIS_STEPS … AXIS_STEPS. */
const AXIS_STEPS = 6;

/** The roots w^k β of the Coxeter orbit that the graph contains, with their positions. */
function orbitInGraph(axis: CoxeterAxis, graph: ChamberGraph): { k: number; at: number[] }[] {
  const n = graph.size;
  const k = new Map(
    Array.from(axis.k, (ki, i) => [axis.coords.subarray(i * n, (i + 1) * n).join(), ki]),
  );
  const out: { k: number; at: number[] }[] = [];
  for (let v = 0; v < graph.count; v++) {
    const ki = k.get(graph.coords.subarray(v * n, (v + 1) * n).join());
    if (ki !== undefined)
      out.push({ k: ki, at: Array.from(graph.positions.subarray(3 * v, 3 * v + 3)) });
  }
  return out.sort((a, b) => a.k - b.k);
}

/** What the orbit overlay shows: which w^k β are circled, or how its mirrors meet the axis. */
function orbitText(axis: CoxeterAxis, rings: { k: number }[], beta: string): string {
  if (rings.length > 0)
    return `Circled: wᵏ${beta} for k = ${rings.map((r) => int(r.k)).join(', ')}`;
  return Number.isNaN(axis.crossings[0])
    ? `The mirrors of wᵏ${beta} miss the axis`
    : `The mirrors of wᵏ${beta}, k = ${int(axis.k[0])}…${axis.k.at(-1)}, cross it log λ apart`;
}

function furtherText(total: number, drawn: number, name: string, depth: number): string {
  const within = Number.isFinite(depth) ? ` within depth ${depth}` : '';
  if (total === 0) return `No other mirror of W(${name})${within} crosses this plane`;
  const nearest = drawn < total ? `, the ${drawn} nearest drawn` : '';
  return `+ ${total} further mirrors of W(${name})${within}${nearest}`;
}
