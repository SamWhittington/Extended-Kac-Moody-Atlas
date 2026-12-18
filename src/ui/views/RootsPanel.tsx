import type { AlgebraInfo, EdgeMode, RootLayout, RootScene } from '../../engine/api';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';
import { defaultEdges, rootLayouts, type Colouring, type RootsOptions } from '../state';
import { Panel } from './Chrome';

const LAYOUT_LABEL: Record<RootLayout, string> = {
  coxeter: 'Coxeter plane',
  coxeter3d: '3D',
  affine3d: 'Levels',
  force2d: 'Graph',
  force: 'Graph 3D',
};

const isGraph = (layout: RootLayout) => layout === 'force' || layout === 'force2d';

export const MAX_DEPTH = 60;

export function RootsPanel({
  info,
  options: o,
  scene,
  spin,
  onSpin,
  onChange,
}: {
  info: AlgebraInfo;
  options: RootsOptions;
  scene: RootScene | null;
  spin: boolean;
  onSpin: (on: boolean) => void;
  onChange: (patch: Partial<RootsOptions>) => void;
}) {
  const finite = info.kind === 'finite';
  const angles = info.coxeter.planeAngles;
  const h = info.finite?.coxeterNumber;
  const angle = angles[o.plane] ?? 0;
  const planeLabel = h
    ? `exponent ${Math.round((angle * h) / (2 * Math.PI))}`
    : `${(angle / Math.PI).toFixed(3)}π`;
  return (
    <Panel title="Root system">
      <Field label="Layout">
        <Segmented
          label="Layout"
          options={rootLayouts(info).map((l) => ({ value: l, label: LAYOUT_LABEL[l] }))}
          value={o.layout}
          // Projections read best with ±roots; graphs, as in the paper, with positive roots.
          onChange={(layout) =>
            onChange({ layout, edges: defaultEdges(layout, info), signed: !isGraph(layout) })
          }
        />
      </Field>
      {o.layout === 'coxeter' && angles.length > 1 && (
        <Field label="Rotation plane of w" value={planeLabel}>
          <Slider
            label="Rotation plane"
            value={o.plane}
            min={0}
            max={angles.length - 1}
            onChange={(plane) => onChange({ plane })}
          />
        </Field>
      )}
      {!finite && (
        <Field
          label="Reflection depth"
          value={scene && scene.truncated ? `${scene.depthReached} (limit)` : o.depth}
        >
          <Slider
            label="Reflection depth"
            value={o.depth}
            min={1}
            max={MAX_DEPTH}
            onChange={(depth) => onChange({ depth })}
          />
        </Field>
      )}
      <Field label="Edges">
        <Segmented<EdgeMode>
          label="Edges"
          options={[
            { value: 'reflections', label: 'Reflections', title: 'β — sᵢβ: the reflection graph' },
            {
              value: 'coxeter',
              label: 'Coxeter',
              title: 'β — wβ: the orbits of the Coxeter element',
            },
            {
              value: 'nearest',
              label: 'Nearest',
              disabled: !finite,
              title: 'Pairs of roots at the smallest distance',
            },
            { value: 'none', label: 'None' },
          ]}
          value={o.edges}
          onChange={(edges) => onChange({ edges })}
        />
      </Field>
      <Field label="Colour">
        <Segmented<Colouring>
          label="Colour"
          options={[
            { value: 'orbit', label: 'Weyl orbit' },
            { value: 'depth', label: 'Depth' },
          ]}
          value={o.colour}
          onChange={(colour) => onChange({ colour })}
        />
      </Field>
      <Toggle
        label="Negative roots"
        checked={o.signed}
        onChange={(signed) => onChange({ signed })}
      />
      {!finite && (
        <Toggle
          label="Prune loose ends"
          title="Remove the roots left dangling by the depth cut, so that every cell closes"
          checked={o.prune}
          onChange={(prune) => onChange({ prune })}
        />
      )}
      {isGraph(o.layout) && info.name.startsWith('A1+') && (
        <Toggle
          label="Tree of blocks"
          checked={o.blocks}
          title="Orbits of W(A₁ × Aₙ) and W(Aₙ₊₁), joined where they share an orbit of W(Aₙ): a tree (Prop. 6)"
          onChange={(blocks) => onChange({ blocks })}
        />
      )}
      {isGraph(o.layout) && (
        <Toggle
          label="Fill cells"
          checked={o.cells}
          title="The rank-2 cells: squares (m = 2), hexagons (3), octagons (4), dodecagons (6)"
          onChange={(cells) => onChange({ cells })}
        />
      )}
      {o.layout !== 'coxeter' && o.layout !== 'force2d' && (
        <Toggle label="Rotate" checked={spin} onChange={onSpin} />
      )}
    </Panel>
  );
}
