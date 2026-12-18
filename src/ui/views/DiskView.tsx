import { useEffect } from 'react';
import { DiskRenderer } from '../../render/disk/DiskRenderer';
import { specName } from '../../spec';
import { Segmented } from '../controls/Segmented';
import { Field } from '../controls/Field';
import { useEngine } from '../engine';
import type { DiskOptions } from '../state';
import { Hints, Notice, Panel, Progress, Status } from './Chrome';
import { coxeterSymbol } from './coxeterSymbol';
import { OrbitLegend } from './Legend';
import { SubgroupList } from './SubgroupList';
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

  useEffect(() => {
    if (renderer && scene.data) renderer.show(scene.data);
  }, [renderer, scene.data]);
  useEffect(() => renderer?.setMode(options.mode), [renderer, options.mode]);

  const set = (patch: Partial<DiskOptions>) => dispatch({ type: 'disk', patch });
  return (
    <>
      <div ref={host} className={styles.host} />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && list && list.length > 0 && (
        <Panel title="Triangle groups">
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(group) => set({ group })}
          />
          <Field label="Picture">
            <Segmented
              label="Picture"
              options={[
                {
                  value: 'mirrors',
                  label: 'Mirrors',
                  title: 'The mirrors of all reflections, chambers shaded by parity',
                },
                {
                  value: 'tiling',
                  label: 'Uniform tiling',
                  title: 'The omnitruncated tiling: the Cayley graph of the group',
                },
              ]}
              value={options.mode}
              onChange={(mode) => set({ mode })}
            />
          </Field>
        </Panel>
      )}
      {info && group && (
        <Status>
          <OrbitLegend info={info} orbits={group.orbits} />
          <span>
            W{coxeterSymbol(group.coxeter)} acting on {SPACE[group.geometry]}
          </span>
        </Status>
      )}
      <Hints>Drag to move · Shift-drag to rotate · Scroll to zoom · Double-click to reset</Hints>
      {list && list.length === 0 && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle group.
        </Notice>
      )}
      {(groups.error || scene.error) && <Notice tone="error">{groups.error ?? scene.error}</Notice>}
    </>
  );
}
