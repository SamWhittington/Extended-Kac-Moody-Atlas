import { useEffect, useMemo, useState } from 'react';
import type { AlgebraInfo } from '../../../engine/api';
import { Crystal } from '../../../render/geode/crystal';
import { GeodeRenderer, type GeodePick } from '../../../render/geode/GeodeRenderer';
import { cellColours, cellOrder } from '../../../render/geode/palette';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import type { GeodeOptions } from '../../options/geode';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { DepthLegend, OrbitLegend } from '../Legend';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { generatorNames } from '../words';
import { ABOUT_GEODE } from './about';
import { ballText, cellNames, spaceText, type CellName } from './names';

/** Letters of a word written out; longer ones are cut. */
const LETTERS = 12;

/** The solid ball of a reflection group of 3-space, cut open to show its cells. */
export default function GeodeView({ spec, info, options, dispatch }: ViewProps<GeodeOptions>) {
  const [hover, setHover] = useState<GeodePick | null>(null);
  const [breathing, setBreathing] = useState(false);
  const [drifting, setDrifting] = useState(false);
  /** The radius while the ball breathes, in per cent. */
  const [breath, setBreath] = useState<number | null>(null);
  const [host, renderer] = useRenderer(
    (el) =>
      new GeodeRenderer(el, {
        hover: setHover,
        breathe: (share) => setBreath(Math.round(100 * share)),
      }),
  );
  const name = specName(spec);
  const solid = useEngine('info', 'honeycombs', info ? [spec] : null);
  const own = solid.args && specName(solid.args[0]) === name ? solid.data : null;
  // Without four roots that will do, the groups of three.
  const plane = useEngine('info', 'subgroups', own?.length === 0 ? [spec, 3] : null);
  const planar = plane.args && specName(plane.args[0]) === name ? plane.data : null;
  const list = own?.length ? own : own && planar;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'geode', group ? [spec, group.roots] : null);
  const data = scene.data;
  const { colour, cut, through, mirrors, bands } = options;
  const radius = breath ?? options.radius;

  useEffect(() => {
    if (renderer && data) renderer.show(data);
  }, [renderer, data]);
  useEffect(
    () => renderer?.setLook({ colour, cut, through: through / 100, mirrors, bands }),
    [renderer, colour, cut, through, mirrors, bands],
  );
  useEffect(() => {
    renderer?.setBreathing(breathing);
    if (!breathing) renderer?.setRadius(options.radius / 100);
  }, [renderer, breathing, options.radius]);
  useEffect(() => renderer?.setDrifting(drifting), [renderer, drifting]);

  const set = (patch: Partial<GeodeOptions>) => dispatch({ type: 'geode', patch });
  /** The ball keeps the radius at which it stops breathing, or takes the one given. */
  const hold = (r: number) => {
    setBreathing(false);
    setBreath(null);
    set({ radius: r });
  };
  const crystal = useMemo(() => data && new Crystal(data), [data]);
  const shown = scene.current && group ? data : null;
  const cells = shown && group ? cellNames(group, shown) : null;
  const ball = shown && crystal && ballText(shown, crystal.ball(radius / 100).geodesic);
  const empty = list?.length === 0;
  const error = solid.error ?? plane.error ?? scene.error;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        style={{ visibility: empty ? 'hidden' : 'visible' }}
        role="img"
        aria-label="A solid ball filled with the cells of the reflection group"
      />
      <Progress active={solid.loading || plane.loading || scene.loading} fraction={null} />
      {info && list && group && (
        <Panel title="The geode" about={ABOUT_GEODE}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g })}
          />
          <Field label="Cut">
            <Segmented
              label="Cut"
              options={[
                { value: 'whole', label: 'Whole', title: 'The ball as it is, with its skin' },
                { value: 'half', label: 'Half', title: 'Take away what is above a plane' },
                {
                  value: 'corner',
                  label: 'Corner',
                  title: 'Take out a corner between three planes',
                },
              ]}
              value={cut}
              onChange={(c) => set({ cut: c })}
            />
          </Field>
          {cut !== 'whole' && (
            <Field label="Depth of the cut" value={`${through}%`}>
              <Slider
                label="Depth of the cut"
                title="Move the cut through the ball; half way it passes through the centre"
                value={through}
                min={0}
                max={100}
                onChange={(v) => set({ through: v })}
              />
            </Field>
          )}
          <Field label="Radius" value={`${radius}%`}>
            <Slider
              label="Radius"
              title="The radius of the ball in its own space, in per cent of the largest shown"
              value={radius}
              min={5}
              max={100}
              onChange={hold}
            />
          </Field>
          <Toggle
            label="Breathe"
            title="Let the ball grow and shrink, so that its skin passes through the whole crystal"
            checked={breathing}
            onChange={(on) => (on ? setBreathing(true) : hold(radius))}
          />
          <Toggle
            label="Drift"
            title="Let the crystal move slowly through the ball, for ever"
            checked={drifting}
            onChange={setDrifting}
          />
          <Field label="Colour">
            <Segmented
              label="Colour"
              options={[
                {
                  value: 'cells',
                  label: 'Cells',
                  title: 'A colour for each kind of polyhedron of the omnitruncated honeycomb',
                },
                {
                  value: 'chambers',
                  label: 'Chambers',
                  title:
                    'Light and dark for chambers that are mirror images, in the colour of the root whose mirror is nearest',
                },
                {
                  value: 'depth',
                  label: 'Depth',
                  title: 'The least number of reflections that lead to a chamber from the centre',
                },
              ]}
              value={colour}
              onChange={(c) => set({ colour: c })}
            />
          </Field>
          <Toggle
            label="Mirrors"
            title="Show where the mirrors cut the cells into chambers"
            checked={mirrors}
            onChange={(on) => set({ mirrors: on })}
          />
          {colour === 'cells' && (
            <Toggle
              label="Agate"
              title="Layer each cell from its faces inwards, as agate grows"
              checked={bands}
              onChange={(on) => set({ bands: on })}
            />
          )}
        </Panel>
      )}
      {info && group && shown && cells && crystal && (
        <Status>
          {colour === 'cells' && <CellLegend cells={cells} data={shown} />}
          {colour === 'chambers' && <OrbitLegend info={info} orbits={group.orbits} />}
          {colour === 'depth' && <DepthLegend max={crystal.depth} />}
          <span>{spaceText(group, shown)}</span>
          {ball && <span>{ball}</span>}
        </Status>
      )}
      {!empty && (
        <Hints>
          Drag to turn · Shift-drag to move the crystal · Scroll to zoom · Double-click to reset
        </Hints>
      )}
      {hover && cells && group && info && (
        <div
          className={views.tooltip}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 300
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <Cell pick={hover} cells={cells} names={generatorNames(group, info)} />
        </div>
      )}
      {info && empty && <Notice>{emptyReason(info)}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

function CellLegend({ cells, data }: { cells: CellName[]; data: Parameters<typeof ballText>[0] }) {
  const colours = cellColours(data.vertices);
  return (
    <div className={views.legend}>
      {cellOrder(data.vertices).map((k) => (
        <span key={k}>
          <i style={{ background: colours[k] }} />
          {cells[k].many}
        </span>
      ))}
    </div>
  );
}

/** What is under the pointer: the cell, and a shortest word for the chamber. */
function Cell({ pick, cells, names }: { pick: GeodePick; cells: CellName[]; names: string[] }) {
  const { one, about } = cells[pick.cell];
  const letters = pick.word.slice(0, LETTERS).map((s) => names[s]);
  const w = letters.length ? letters.join('') + (pick.word.length > LETTERS ? '…' : '') : '1';
  return (
    <>
      <b>{one[0].toUpperCase() + one.slice(1)}</b>
      <span>{about}</span>
      <br />
      <span>
        in the chamber of w = {w}, of length {pick.word.length}
      </span>
    </>
  );
}

const emptyReason = (info: AlgebraInfo): string =>
  `A solid ball needs at least three independent roots, and this algebra has ${info.cartan.length === 1 ? 'one' : 'two'}: choose a higher rank, or extend it.`;
