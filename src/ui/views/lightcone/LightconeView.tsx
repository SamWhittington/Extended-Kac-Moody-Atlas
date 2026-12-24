import { useEffect, useMemo, useState } from 'react';
import type { RootCone } from '../../../engine/api';
import { LightconeRenderer, type ConeHover } from '../../../render/lightcone/LightconeRenderer';
import { IMAGINARY_RAMP, NULL_COLOUR } from '../../../render/lightcone/palette';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { count } from '../../format';
import type { LightconeOptions } from '../../options/lightcone';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { coxeterSymbol } from '../coxeterSymbol';
import { OrbitLegend } from '../Legend';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { ABOUT } from './about';
import { census, defaultHeight, heightRange } from './census';
import { ConeTooltip } from './ConeTooltip';

const MAX_ROOTS = 9000;

const SPACE = {
  hyperbolic: 'in Minkowski space',
  euclidean: 'round the null line',
  spherical: 'in Euclidean space',
};

const RAMP = {
  width: 84,
  height: 8,
  borderRadius: 4,
  background: `linear-gradient(90deg, ${IMAGINARY_RAMP.join(', ')})`,
};

/** The roots of the algebra of a rank-3 slice in the space they span. */
export default function LightconeView({
  spec,
  info,
  options: o,
  dispatch,
}: ViewProps<LightconeOptions>) {
  const [hover, setHover] = useState<ConeHover | null>(null);
  const [rapidity, setRapidity] = useState(0);
  const [spin, setSpin] = useState(true);
  const [host, renderer] = useRenderer((el) => new LightconeRenderer(el, setHover, setRapidity));
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(o.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const cone = useEngine(
    'scene',
    'rootCone',
    group ? [spec, group.roots, { maxRoots: MAX_ROOTS }] : null,
  );
  const shown = cone.data;
  const height = shown ? shownHeight(shown, o.height) : 0;
  const roots = useMemo(() => (shown ? census(shown, height) : null), [shown, height]);

  useEffect(() => {
    if (renderer && shown) renderer.show(shown);
  }, [renderer, shown]);
  useEffect(() => {
    if (renderer && shown && roots) renderer.setHeight(height, roots.largest);
  }, [renderer, shown, height, roots]);
  useEffect(() => renderer?.setFlat(Math.min(o.flat, 100) / 100), [renderer, o.flat]);
  useEffect(() => renderer?.setBoosting(o.drag === 'boost'), [renderer, o.drag]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);

  const set = (patch: Partial<LightconeOptions>) => dispatch({ type: 'lightcone', patch });
  const geometry = shown?.geometry ?? 'hyperbolic';
  const other = BOOST[geometry].label.toLowerCase();
  const empty = list?.length === 0;
  const error = groups.error ?? cone.error;
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="The roots in the space they span"
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || cone.loading} fraction={null} />
      {info && list && !empty && (
        <Panel title="The light cone" about={ABOUT}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g, height: 0 })}
          />
          {shown && geometry !== 'spherical' && (
            <Field label="Height" value={height}>
              <Slider
                label="Height"
                title="Draw the roots up to this height, the sum of their coefficients; the short roots of a slice count for less"
                value={height}
                min={heightRange(shown)[0]}
                max={heightRange(shown)[1]}
                onChange={(h) => set({ height: h === defaultHeight(shown) ? 0 : h })}
              />
            </Field>
          )}
          <Field label="Flatten" value={`${Math.min(o.flat, 100)}%`}>
            <Slider
              label="Flatten"
              title="Carry the roots from their space onto the disk, where the real roots become their mirrors"
              value={Math.min(o.flat, 100)}
              min={0}
              max={100}
              onChange={(flat) => set({ flat })}
            />
          </Field>
          <Field label="Drag to">
            <Segmented
              label="Drag to"
              options={[
                { value: 'turn', label: 'Turn', title: 'Dragging turns the camera' },
                { value: 'boost', label: BOOST[geometry].label, title: BOOST[geometry].title },
              ]}
              value={o.drag}
              onChange={(drag) => set({ drag })}
            />
          </Field>
          <Toggle
            label="Rotate"
            title="Turn the picture slowly about the vertical axis; it waits while the pointer names a root"
            checked={spin}
            onChange={setSpin}
          />
        </Panel>
      )}
      {info && group && shown && roots && !empty && (
        <Status>
          <div className={styles.legend}>
            <OrbitLegend info={info} orbits={shown.shells.flatMap((s) => s.orbits)} />
            {roots.null > 0 && (
              <span>
                <i style={{ background: NULL_COLOUR }} />
                null
              </span>
            )}
            {roots.imaginary > 0 && (
              <span>
                imaginary, multiplicity {count(roots.least)}
                <i style={RAMP} />
                {count(roots.largest)}
              </span>
            )}
          </div>
          <span>
            {coxeterSymbol(group.cartan)} {SPACE[geometry]} ·{' '}
            {[
              `${count(roots.real)} real`,
              ...(roots.null ? [`${count(roots.null)} null`] : []),
              ...(roots.imaginary ? [`${count(roots.imaginary)} imaginary`] : []),
            ].join(', ')}{' '}
            positive roots{geometry === 'spherical' ? '' : ` to height ${height}`}
          </span>
          {rapidity > 0.005 && <span>{BOOST[geometry].status(rapidity)}</span>}
        </Status>
      )}
      {!empty && (
        <Hints>
          Drag to {o.drag === 'turn' ? 'turn' : other} · Shift-drag to{' '}
          {o.drag === 'turn' ? other : 'turn'} · Scroll to zoom · Double-click to reset
        </Hints>
      )}
      {hover && shown && info && group && (
        <ConeTooltip hover={hover} cone={shown} info={info} group={group} />
      )}
      {list && empty && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no slice to draw.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

/** What the second way of dragging is in each geometry. */
const BOOST = {
  hyperbolic: {
    label: 'Boost',
    title: 'Dragging applies a Lorentz transformation: every root slides along its hyperboloid',
    status: (r: number) =>
      `Boosted by rapidity ${r.toFixed(2)}, ${Math.tanh(r).toFixed(3)} of light speed`,
  },
  euclidean: {
    label: 'Shear',
    title: 'Dragging shears the cylinder, as a translation of the Euclidean plane does',
    status: (r: number) => `Sheared: the plane has moved by ${r.toFixed(2)}`,
  },
  spherical: {
    label: 'Tilt',
    title: 'Dragging tilts the roots themselves: a rotation of the sphere',
    status: (r: number) => `Tilted by ${((r * 180) / Math.PI).toFixed(0)}°`,
  },
};

/** The height asked for, within what was computed; 0 asks for the default. */
function shownHeight(cone: RootCone, asked: number): number {
  const [lo, hi] = heightRange(cone);
  return asked === 0 ? defaultHeight(cone) : Math.min(Math.max(asked, lo), hi);
}
