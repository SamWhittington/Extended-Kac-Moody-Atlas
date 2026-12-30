import type { AlgebraInfo, AlgebraSpec, EdgeMode, RootLayout, RootScene } from '../../engine/api';
import { Field } from '../controls/Field';
import { Segmented } from '../controls/Segmented';
import { Slider } from '../controls/Slider';
import { Toggle } from '../controls/Toggle';
import {
  defaultEdges,
  orbitsChosen,
  orbitsOffered,
  rootLayouts,
  type Colouring,
  type RootsOptions,
} from '../state';
import { Panel } from './Chrome';
import { ABOUT } from './about';

const LAYOUT: Record<RootLayout, { label: string; title: string }> = {
  coxeter: {
    label: 'Coxeter plane',
    title: 'Project the roots onto a plane in which the Coxeter element w acts as a rotation',
  },
  coxeter3d: {
    label: '3D',
    title: 'The roots of the finite algebra, seen in three dimensions of their space',
  },
  affine3d: {
    label: 'Levels',
    title: 'Each affine root as its finite part in the Coxeter plane of g, raised by its level',
  },
  force2d: {
    label: 'Graph',
    title: 'The reflection graph β — sᵢβ laid out in the plane, one Weyl orbit per panel',
  },
  force: { label: 'Graph 3D', title: 'The reflection graph β — sᵢβ laid out in space' },
};

const isGraph = (layout: RootLayout) => layout === 'force' || layout === 'force2d';

export const MAX_DEPTH = 60;
/** The orbits of deeper roots soon fill the picture: the engine holds the depth back sooner. */
export const MAX_ORBIT_DEPTH = 12;

export function RootsPanel({
  spec,
  info,
  options: o,
  scene,
  spin,
  onSpin,
  onChange,
}: {
  spec: AlgebraSpec;
  info: AlgebraInfo;
  options: RootsOptions;
  scene: RootScene | null;
  spin: boolean;
  onSpin: (on: boolean) => void;
  onChange: (patch: Partial<RootsOptions>) => void;
}) {
  const finite = info.kind === 'finite';
  // The orbits of w have a depth of their own and no loose ends; where they cannot be drawn the
  // scene says so (no steps) and the roots within the depth stand in.
  const orbits = orbitsChosen(o, spec) && scene?.steps !== 0;
  const angles = info.coxeter.planeAngles;
  const h = info.finite?.coxeterNumber;
  const angle = angles[o.plane] ?? 0;
  const planeLabel = h
    ? `exponent ${Math.round((angle * h) / (2 * Math.PI))}`
    : `${(angle / Math.PI).toFixed(3)}π`;
  return (
    <Panel title="Root system" about={ABOUT.roots}>
      <Field label="Layout">
        <Segmented
          label="Layout"
          options={rootLayouts(info).map((l) => ({ value: l, ...LAYOUT[l] }))}
          value={o.layout}
          // Projections read best with ±roots; graphs, as in the paper, with positive roots.
          onChange={(layout) =>
            onChange({ layout, edges: defaultEdges(layout, finite), signed: !isGraph(layout) })
          }
        />
      </Field>
      {o.layout === 'coxeter' && angles.length > 1 && (
        <Field label="Rotation plane of w" value={planeLabel}>
          <Slider
            label="Rotation plane"
            title="Which rotation plane of w to project onto: each has its own angle of rotation"
            value={o.plane}
            min={0}
            max={angles.length - 1}
            onChange={(plane) => onChange({ plane })}
          />
        </Field>
      )}
      {orbits && (
        <Field
          label="Reflection depth"
          value={scene && scene.truncated ? `${scene.orbitDepth} (limit)` : o.orbitDepth}
        >
          <Slider
            label="Reflection depth"
            title="Draw the orbits of the roots reached from a simple root by at most this many reflections: 0 for the simple roots alone"
            value={o.orbitDepth}
            min={0}
            max={MAX_ORBIT_DEPTH}
            onChange={(orbitDepth) => onChange({ orbitDepth })}
          />
        </Field>
      )}
      {!finite && !orbits && (
        <Field
          label="Reflection depth"
          value={scene && scene.truncated ? `${scene.depthReached} (limit)` : o.depth}
        >
          <Slider
            label="Reflection depth"
            title="Show the roots reached from a simple root by at most this many reflections"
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
              title: finite
                ? 'Join the pairs of roots at the smallest distance: for A, D and E the edges of the root polytope'
                : 'Join the pairs of roots at the smallest positive distance in the invariant form, which is indefinite here',
            },
            { value: 'none', label: 'None', title: 'Draw the roots without edges' },
          ]}
          value={o.edges}
          // With the layout shown, which may stand in for one the algebra lacks.
          onChange={(edges) => onChange({ edges, layout: o.layout })}
        />
      </Field>
      <Field label="Colour">
        <Segmented<Colouring>
          label="Colour"
          options={[
            {
              value: 'orbit',
              label: 'Weyl orbit',
              title: 'Colour each root by its Weyl orbit, as in the Dynkin diagram',
            },
            {
              value: 'depth',
              label: 'Depth',
              title: 'Colour each root by its reflection depth, from the simple roots outwards',
            },
          ]}
          value={o.colour}
          onChange={(colour) => onChange({ colour })}
        />
      </Field>
      <Toggle
        label="Negative roots"
        title="Also show −β for each root β"
        checked={o.signed}
        onChange={(signed) => onChange({ signed })}
      />
      {orbitsOffered(o, spec) && (
        <Toggle
          label="Coxeter orbits"
          title="Draw whole orbits under the Coxeter element w, of the simple roots and of the roots within the reflection depth: they lie evenly round their circles, as the roots of a finite algebra do. Off: only the roots within the reflection depth"
          checked={o.orbits}
          onChange={(orbits) => onChange({ orbits })}
        />
      )}
      {orbits && (
        <Toggle
          label="Grow"
          title="Draw the picture growing from the simple roots: their orbits under w first, then those of the roots of each reflection depth in turn, each edge reaching across as its roots appear. Switch on again to replay"
          checked={o.grow}
          onChange={(grow) => onChange({ grow })}
        />
      )}
      {!finite && !orbits && (
        <Toggle
          label="Prune loose ends"
          title="Remove the roots that the depth cut leaves hanging by a single edge"
          checked={o.prune}
          onChange={(prune) => onChange({ prune })}
        />
      )}
      {isGraph(o.layout) && !!spec.ext && info.name.startsWith('A1+') && (
        <Toggle
          label="Tree of blocks"
          checked={o.blocks}
          title="Orbits of W(A₁ × Aₙ) and W(Aₙ₊₁), joined where they share an orbit of W(Aₙ): a tree"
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
        <Toggle
          label="Rotate"
          title="Turn the picture slowly about the vertical axis"
          checked={spin}
          onChange={onSpin}
        />
      )}
    </Panel>
  );
}
