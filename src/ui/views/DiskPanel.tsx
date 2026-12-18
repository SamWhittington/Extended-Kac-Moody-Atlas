import type { AlgebraInfo, AlgebraSpec, Subgroup } from '../../engine/api';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';
import { algebraName } from '../format';
import type { DiskOptions } from '../state';
import { Panel } from './Chrome';
import { SubgroupList } from './SubgroupList';

/**
 * Why the mirrors of the whole Weyl group cannot be drawn on the plane of this group, or null.
 * They can when the plane is a slice of the space W acts on: hyperbolic planes, and spheres of
 * finite algebras.
 */
export function sliceUnavailable(group: Subgroup, info: AlgebraInfo): string | null {
  if (group.geometry === 'hyperbolic') return null;
  if (group.geometry === 'spherical' && info.kind === 'finite') return null;
  return group.geometry === 'euclidean'
    ? 'The plane of a Euclidean group is not a slice of the space the Weyl group acts on'
    : 'This sphere lies in a positive definite subspace, outside the space the Weyl group acts on';
}

export function DiskPanel({
  spec,
  info,
  groups,
  index,
  options: o,
  onChange,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo;
  groups: Subgroup[];
  index: number;
  options: DiskOptions;
  onChange: (patch: Partial<DiskOptions>) => void;
}) {
  const unavailable = sliceUnavailable(groups[index], info);
  return (
    <Panel title="Triangle groups">
      <SubgroupList
        groups={groups}
        info={info}
        selected={index}
        onSelect={(group) => onChange({ group })}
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
          value={o.mode}
          onChange={(mode) => onChange({ mode })}
        />
      </Field>
      <Toggle
        label={`Every mirror of W(${algebraName(spec)})`}
        checked={o.all}
        disabled={unavailable !== null}
        title={
          unavailable ??
          'Also draw, finer, the mirrors of the whole Weyl group that cross this plane'
        }
        onChange={(all) => onChange({ all })}
      />
      {o.all && !unavailable && info.kind !== 'finite' && (
        <Field label="Reflection depth" value={o.depth}>
          <Slider
            label="Reflection depth"
            value={o.depth}
            min={2}
            max={24}
            onChange={(depth) => onChange({ depth })}
          />
        </Field>
      )}
    </Panel>
  );
}
