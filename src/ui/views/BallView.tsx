import { useEffect, useState } from 'react';
import { BallRenderer } from '../../render/ball/BallRenderer';
import { specName } from '../../spec';
import { Field } from '../controls/Field';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';
import { useEngine } from '../engine';
import { Segmented } from '../controls/Segmented';
import { count, rootString } from '../format';
import type { BallOptions } from '../state';
import { Hints, Notice, Panel, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { OrbitLegend } from './Legend';
import { SubgroupList } from './SubgroupList';
import type { ViewProps } from './types';
import { useRenderer } from './useRenderer';
import { generatorNames, rootNames } from './words';
import styles from './views.module.css';
import { ABOUT } from './about';

/** Mirror circles smaller than this (radians) are left out: they are below a pixel. */
const MIN_ANGLE = 0.012;
const MAX_DEPTH = 40;
/** Mirrors of w^k β for k = −AXIS_STEPS … AXIS_STEPS. */
const AXIS_STEPS = 5;

export default function BallView({ spec, info, options, dispatch }: ViewProps<BallOptions>) {
  const [spin, setSpin] = useState(true);
  const [host, renderer] = useRenderer((el) => new BallRenderer(el));
  const groups = useEngine('info', 'subgroups', info ? [spec, 4] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const depth = Math.min(Math.max(options.depth, 1), MAX_DEPTH);
  const scene = useEngine(
    'scene',
    'ballScene',
    group ? [spec, group.roots, { depth, minAngle: MIN_ANGLE }] : null,
  );
  // The mirror budget cut the search short.
  const limit = scene.current && scene.data!.depthReached < depth ? scene.data!.depthReached : null;

  // The axis of the Coxeter element and the Coxeter orbit of a generator (Sect. 6.5).
  const base = Math.min(options.base, 3);
  const axis = useEngine(
    'scene',
    'coxeterAxis',
    group && options.axis ? [spec, group.roots, { base, steps: AXIS_STEPS }] : null,
  );
  const shownAxis = options.axis && axis.current ? axis.data : null;

  useEffect(() => {
    if (renderer && scene.data) renderer.show(scene.data, options.grow);
  }, [renderer, scene.data, options.grow]);
  useEffect(() => renderer?.showAxis(shownAxis), [renderer, shownAxis]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);

  const set = (patch: Partial<BallOptions>) => dispatch({ type: 'ball', patch });
  const empty = list?.length === 0;
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || scene.loading || axis.loading} fraction={null} />
      {info && list && !empty && (
        <Panel title="Tetrahedral groups" about={ABOUT.ball}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g })}
          />
          <Field label="Reflection depth" value={limit === null ? depth : `${limit} (limit)`}>
            <Slider
              label="Reflection depth"
              title="Draw the mirrors of the roots reached by at most this many reflections"
              value={depth}
              min={1}
              max={MAX_DEPTH}
              onChange={(d) => set({ depth: d })}
            />
          </Field>
          <Toggle
            label="Coxeter axis"
            checked={options.axis}
            title="The axis of the Coxeter element w of this group, which it moves by log λ while turning about it, and the mirrors of the Coxeter orbit wᵏβ"
            onChange={(on) => set({ axis: on })}
          />
          {options.axis && group && (
            <Field label="Orbit of">
              <Segmented
                label="Orbit of"
                options={group.roots.map((r, i) => ({
                  value: i,
                  label: rootNames(group, info)[i],
                  title: `Mark the Coxeter orbit wᵏβ of β = ${rootString(r, info.labels)}`,
                }))}
                value={base}
                onChange={(b) => set({ base: b })}
              />
            </Field>
          )}
          <Toggle
            label="Grow"
            title="Draw the mirrors one reflection depth after another, from the generators outwards; switch on again to replay"
            checked={options.grow}
            onChange={(on) => set({ grow: on })}
          />
          <Toggle
            label="Rotate"
            title="Turn the ball slowly about the vertical axis"
            checked={spin}
            onChange={setSpin}
          />
        </Panel>
      )}
      {info && group && scene.data && !empty && (
        <Status>
          <OrbitLegend info={info} orbits={group.orbits} />
          <span>
            W{coxeterSymbol(group.cartan)} on hyperbolic 3-space · {count(scene.data.count)} mirrors
          </span>
          {shownAxis && (
            <span>
              w = {shownAxis.order.map((i) => generatorNames(group, info)[i]).join('')} moves along
              its axis by log λ = {Math.log(shownAxis.lambda).toFixed(4)}, turning{' '}
              {((shownAxis.turn! * 180) / Math.PI).toFixed(1)}° about it
            </span>
          )}
        </Status>
      )}
      {!empty && (
        <Hints>
          Drag to rotate · Scroll to zoom · Double-click to reset · Mirrors drawn where they meet
          the sphere at infinity
        </Hints>
      )}
      {info && empty && <Notice>{emptyReason(info.kind, info.cartan.length)}</Notice>}
      {(groups.error || scene.error || axis.error) && (
        <Notice tone="error">{groups.error ?? scene.error ?? axis.error}</Notice>
      )}
    </>
  );
}

function emptyReason(kind: string, rank: number): string {
  if (kind === 'finite')
    return 'A finite Weyl group acts on a sphere: there is no hyperbolic space here. Choose an extended algebra (n ≥ 1).';
  if (kind === 'affine')
    return 'An affine Weyl group acts on Euclidean space: hyperbolic space appears from the first extension on.';
  if (rank === 3)
    return 'This algebra has rank 3: its Weyl group acts on the hyperbolic plane. See the Poincaré disk.';
  return 'No hyperbolic tetrahedral subgroups were found among the roots of small height.';
}
