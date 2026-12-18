import { useEffect } from 'react';
import { DiskRenderer } from '../../render/disk/DiskRenderer';
import { specName } from '../../spec';
import { useEngine } from '../engine';
import { algebraName } from '../format';
import type { DiskOptions } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { DiskPanel, sliceUnavailable } from './DiskPanel';
import { OrbitLegend } from './Legend';
import type { ViewProps } from './types';
import { useRenderer } from './useRenderer';
import styles from './views.module.css';

const SPACE = {
  hyperbolic: 'the hyperbolic plane',
  euclidean: 'the Euclidean plane',
  spherical: 'the sphere',
};

export default function DiskView({ spec, info, options, dispatch }: ViewProps<DiskOptions>) {
  const [host, renderer] = useRenderer((el) => new DiskRenderer(el));
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'diskScene', group ? [spec, group.roots] : null);
  const all = options.all && group && info && !sliceUnavailable(group, info);
  // Finite root systems are drawn whole; otherwise within the chosen depth.
  const depth = info?.kind === 'finite' ? Infinity : options.depth;
  const query = { depth: Math.min(depth, 999) };
  const slice = useEngine('scene', 'sliceMirrors', all ? [spec, group.roots, query] : null);
  // Further mirrors belong to one plane: draw them only over the group they were found for.
  const matching =
    all &&
    scene.args &&
    slice.args &&
    JSON.stringify(slice.args.slice(0, 2)) === JSON.stringify(scene.args);
  const further = matching ? slice.data : null;

  useEffect(() => {
    if (renderer && scene.data) renderer.show(scene.data);
  }, [renderer, scene.data]);
  useEffect(() => renderer?.setFurtherMirrors(further), [renderer, further]);
  useEffect(() => renderer?.setMode(options.mode), [renderer, options.mode]);

  return (
    <>
      <div ref={host} className={styles.host} />
      <Progress active={groups.loading || scene.loading || slice.loading} fraction={null} />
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
        </Status>
      )}
      <Hints>Drag to move · Shift-drag to rotate · Scroll to zoom · Double-click to reset</Hints>
      {list && list.length === 0 && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle group.
        </Notice>
      )}
      {(groups.error || scene.error || slice.error) && (
        <Notice tone="error">{groups.error ?? scene.error ?? slice.error}</Notice>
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
