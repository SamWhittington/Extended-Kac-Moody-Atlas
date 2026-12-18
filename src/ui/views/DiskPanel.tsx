import type { ReactNode } from 'react';
import type { AlgebraInfo, AlgebraSpec, Subgroup } from '../../engine/api';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';
import { algebraName, rootString } from '../format';
import { SHEET, type DiskOptions } from '../state';
import { Panel } from './Chrome';
import { SubgroupList } from './SubgroupList';
import { ABOUT } from './about';
import { orbitRepresentatives, representative, rootNames } from './words';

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

const PICTURES = [
  {
    value: 'mirrors',
    label: 'Mirrors',
    title: 'The mirrors of all reflections, chambers shaded by parity',
  },
  {
    value: 'tiling',
    label: 'Tiling',
    title: 'The omnitruncated tiling: the Cayley graph of the group',
  },
  {
    value: 'graph',
    label: 'Root graph',
    title:
      'The reflection graph of one orbit: the root w⁻¹β at the incentre of the chamber wC (Fig. 2a)',
  },
] as const;

export function DiskPanel({
  spec,
  info,
  groups,
  index,
  options: o,
  onChange,
  table = false,
  children,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo;
  groups: Subgroup[];
  index: number;
  options: DiskOptions;
  onChange: (patch: Partial<DiskOptions>) => void;
  /** The Billiard view: the billiard always on, its controls and then the view's facts first. */
  table?: boolean;
  children?: ReactNode;
}) {
  const group = groups[index];
  const unavailable = sliceUnavailable(group, info);
  const hyperbolic = group.geometry === 'hyperbolic';
  const depthMatters = o.mode === 'graph' || (o.all && !unavailable && info.kind !== 'finite');
  const billiardControls = (
    <>
      <Field label="Start">
        <Segmented
          label="Start"
          options={[
            { value: 'centre', label: 'Centre', title: 'From the centre of the chamber' },
            {
              value: 'axis',
              label: 'Coxeter axis',
              title: 'Along the axis of w: a periodic trajectory',
            },
          ]}
          value={o.start}
          onChange={(start) => onChange({ start })}
        />
      </Field>
      {o.start === 'centre' && (
        <Field label="Direction" value={`${o.angle}°`}>
          <Slider
            label="Direction"
            title="The direction in which the ball leaves the centre of the chamber, in degrees"
            value={o.angle}
            min={0}
            max={359}
            onChange={(angle) => onChange({ angle })}
          />
        </Field>
      )}
      <Field label="Bounces" value={o.bounces}>
        <Slider
          label="Bounces"
          title="How many times the ball reflects off a wall"
          value={o.bounces}
          min={3}
          max={200}
          onChange={(bounces) => onChange({ bounces })}
        />
      </Field>
    </>
  );
  return (
    <Panel
      title={table ? 'Billiard' : 'Triangle groups'}
      about={table ? ABOUT.billiard : ABOUT.disk}
    >
      <SubgroupList
        groups={groups}
        info={info}
        selected={index}
        onSelect={(g) => onChange({ group: g })}
      />
      {table && hyperbolic && billiardControls}
      {table && children}
      <Field label="Picture">
        <Segmented
          label="Picture"
          options={[...PICTURES]}
          value={o.mode}
          onChange={(mode) => onChange({ mode })}
        />
      </Field>
      {(o.mode === 'graph' || (o.axis && hyperbolic)) && (
        <Field label="Orbit of">
          <Segmented
            label="Orbit of"
            // The graph is the same for conjugate generators; their Coxeter orbits differ.
            options={[
              ...(o.mode === 'graph' ? orbitRepresentatives(group.coxeter) : [0, 1, 2]).map(
                (i) => ({
                  value: i,
                  label: rootNames(group, info)[i],
                  title: `${o.mode === 'graph' ? 'Draw the reflection graph of the orbit' : 'Mark the Coxeter orbit wᵏβ'} of β = ${rootString(group.roots[i], info.labels)}`,
                }),
              ),
              // The affine Weyl group also has free orbits, of roots of non-zero level.
              ...(o.mode === 'graph' && group.sheet
                ? [
                    {
                      value: SHEET,
                      label: 'Free sheet',
                      title: `Draw the free orbit of β = ${rootString(group.sheet, info.labels)}, a copy of the Cayley graph (Prop. 4.2)`,
                    },
                  ]
                : []),
            ]}
            value={
              o.base === SHEET && group.sheet && o.mode === 'graph'
                ? SHEET
                : o.mode === 'graph'
                  ? representative(group.coxeter, Math.min(o.base, 2))
                  : Math.min(o.base, 2)
            }
            onChange={(base) => onChange({ base })}
          />
        </Field>
      )}
      <Toggle
        label="Coxeter axis"
        checked={o.axis && hyperbolic}
        disabled={!hyperbolic}
        title={
          hyperbolic
            ? 'The axis of the Coxeter element w of this group, which it moves by log λ, and the mirrors of the Coxeter orbit wᵏβ crossing it (Sect. 6.5)'
            : 'Only a hyperbolic group has a Coxeter element of spectral radius above 1, with an axis'
        }
        onChange={(axis) => onChange({ axis })}
      />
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
      {!table && (
        <Toggle
          label="Billiard"
          checked={o.billiard && hyperbolic}
          disabled={!hyperbolic}
          title={
            hyperbolic
              ? 'A ball bouncing in the chamber, and its unfolding: one geodesic across the chambers (Sect. 10). In the chamber of AE₃ this is gravity near a singularity.'
              : 'The billiard is drawn for hyperbolic groups'
          }
          onChange={(billiard) => onChange({ billiard })}
        />
      )}
      {o.billiard && hyperbolic && !table && billiardControls}
      {depthMatters && (
        <Field label="Reflection depth" value={o.depth}>
          <Slider
            label="Reflection depth"
            title="How far from the generators roots and mirrors are drawn, in reflections"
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
