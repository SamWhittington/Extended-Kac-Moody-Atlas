import { useEffect, useState } from 'react';
import { DiskRenderer } from '../../render/disk/DiskRenderer';
import type { Hover } from '../../render/roots/RootsRenderer';
import { specName } from '../../spec';
import { orbitColour } from '../../theme';
import { useEngine } from '../engine';
import { algebraName, count } from '../format';
import type { DiskOptions } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { DiskPanel, sliceUnavailable } from './DiskPanel';
import { OrbitLegend } from './Legend';
import { RootTooltip } from './RootTooltip';
import type { ViewProps } from './types';
import { useRenderer } from './useRenderer';
import styles from './views.module.css';
import { representative } from './words';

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
  const base = group ? representative(group.coxeter, options.base) : 0;
  const wantGraph = options.mode === 'graph' && group;
  const graph = useEngine(
    'scene',
    'chamberGraph',
    wantGraph ? [spec, group.roots, { base, depth: options.depth }] : null,
  );
  const drawn = wantGraph && same(graph.args, scene.args) ? graph.data : null;
  const orbit = group && graph.args ? orbitColour(group.orbits[graph.args[2].base]) : '#ffffff';

  useEffect(() => {
    if (renderer && scene.data) renderer.show(scene.data);
  }, [renderer, scene.data]);
  useEffect(() => renderer?.setFurtherMirrors(further), [renderer, further]);
  useEffect(() => renderer?.showGraph(drawn, orbit), [renderer, drawn, orbit]);
  useEffect(() => renderer?.setMode(options.mode), [renderer, options.mode]);

  const loading = groups.loading || scene.loading || slice.loading || graph.loading;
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
            W{coxeterSymbol(group.coxeter)} acting on {SPACE[group.geometry]}
          </span>
          {further && (
            <span>{furtherText(further.total, further.count, algebraName(spec), depth)}</span>
          )}
          {drawn && (
            <span>
              {count(drawn.count)} roots within distance {drawn.depthReached} of the generator ·{' '}
              {count(drawn.cells.m.length)} cells
            </span>
          )}
        </Status>
      )}
      <Hints>Drag to move · Shift-drag to rotate · Scroll to zoom · Double-click to reset</Hints>
      {hover && drawn && info && group && (
        <RootTooltip
          hover={hover}
          graph={drawn}
          base={graph.args![2].base}
          info={info}
          group={group}
        />
      )}
      {list && list.length === 0 && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle group.
        </Notice>
      )}
      {(groups.error || scene.error || slice.error || graph.error) && (
        <Notice tone="error">{groups.error ?? scene.error ?? slice.error ?? graph.error}</Notice>
      )}
    </>
  );
}

function furtherText(total: number, drawn: number, name: string, depth: number): string {
  const within = Number.isFinite(depth) ? ` within depth ${depth}` : '';
  if (total === 0) return `No other mirror of W(${name})${within} crosses this plane`;
  const nearest = drawn < total ? `, the ${drawn} nearest drawn` : '';
  return `+ ${total} further mirrors of W(${name})${within}${nearest}`;
}
