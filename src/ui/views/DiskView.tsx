import { useEffect, useMemo, useState } from 'react';
import type { AlgebraInfo, Subgroup } from '../../engine/api';
import { DiskRenderer } from '../../render/disk/DiskRenderer';
import type { Hover } from '../../render/roots/RootsRenderer';
import { specName } from '../../spec';
import { orbitColour } from '../../theme';
import { useEngine } from '../engine';
import { algebraName, count, rootString } from '../format';
import { SHEET, type DiskOptions } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { BilliardFacts } from './BilliardFacts';
import { DiskPanel, sliceUnavailable } from './DiskPanel';
import { billiardText, furtherText, orbitText, tiling } from './diskText';
import { cycleInGraph, orbitInGraph, walkInGraph } from './graphWalks';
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

export default function DiskView({
  spec,
  info,
  options: given,
  dispatch,
  billiard: table = false,
}: ViewProps<DiskOptions> & { billiard?: boolean }) {
  // The Billiard view is this view with the billiard always running, on settings of its own.
  const options = table ? { ...given, billiard: true } : given;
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

  // The reflection graph of one orbit (Fig. 2a): of a generator, or of the free sheet's root.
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
  // The winding cycle of A2 (Prop. 4.3), in the orbit of α1 under W(Â2).
  const winding = useMemo(
    () =>
      drawn && info?.winding && !sheet && isAffineA2(group, info)
        ? cycleInGraph(info.winding, drawn)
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

  // Its length up the tower, for the Billiard view's account of Sect. 10.
  const lorentzian = info?.kind === 'lorentzian';
  const tower = useEngine(
    'scene',
    'spectrum',
    table && lorentzian ? [spec, { order: 'default', upTo: Math.max(spec.ext ?? 1, 1) }] : null,
  );

  const queries = [groups, scene, slice, graph, axis, billiard, tower];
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
          onChange={(patch) => dispatch({ type: table ? 'billiard' : 'disk', patch })}
          table={table}
        >
          {table && lorentzian && (
            <BilliardFacts spec={spec} info={info} spectrum={tower.current ? tower.data : null} />
          )}
        </DiskPanel>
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
              Free orbit (Prop. 4.2) of β = {rootString(sheet, info.labels)}, level{' '}
              {sheet[info.labels.indexOf('-1')]}: the tiling {tiling(group.coxeter)}
            </span>
          )}
          {winding && <span>Vermilion: the winding cycle (Prop. 4.3), once round the tube</span>}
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
      {table && info && (!lorentzian || (group && group.geometry !== 'hyperbolic')) && (
        <Notice>
          {lorentzian
            ? 'This slice is not hyperbolic and has no billiard: choose a hyperbolic one from the list.'
            : 'A cosmological billiard is a chamber in hyperbolic space: choose an extended algebra g⁺ⁿ.'}
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

const MAX_BOUNCES = 200;
const VERMILION = '#f2805a';
/** Mirrors of w^k β for k = −AXIS_STEPS … AXIS_STEPS. */
const AXIS_STEPS = 6;

/** The standard subgroup W(Â2) = ⟨s1, s2, s0⟩ of an A2 tower. */
function isAffineA2(group: Subgroup | null, info: AlgebraInfo): boolean {
  return !!group?.standard && group.geometry === 'euclidean' && info.winding?.length === 6;
}
