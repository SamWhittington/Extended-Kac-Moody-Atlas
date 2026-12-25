import { useEffect, useMemo, useRef, useState } from 'react';
import type { AlgebraInfo, Subgroup } from '../../../engine/api';
import { FilmsRenderer, type FilmHover } from '../../../render/films/FilmsRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import type { FilmsOptions } from '../../options/films';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { OrbitLegend } from '../Legend';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { rootNames } from '../words';
import { ABOUT_FILMS } from './about';
import styles from './films.module.css';
import { describeFilms, filmText, rootOfFilm } from './text';
import { WallPicker } from './WallPicker';

type Group = Pick<Subgroup, 'roots' | 'cartan' | 'orbits'>;

/** The whole Weyl group of an algebra of small rank, which has no four roots to choose. */
const whole = (info: AlgebraInfo): Group => ({
  roots: info.cartan.map((_, i) => info.cartan.map((_, j) => (i === j ? 1 : 0))),
  cartan: info.cartan,
  orbits: info.orbits,
});

/** The mirrors of a reflection group of a 3-dimensional space as soap films. */
export default function FilmsView({ spec, info, options, dispatch }: ViewProps<FilmsOptions>) {
  const [flow, setFlow] = useState(true);
  const [drift, setDrift] = useState(true);
  const [hover, setHover] = useState<FilmHover | null>(null);
  const [host, renderer] = useRenderer((el) => new FilmsRenderer(el, setHover));
  const groups = useEngine('info', 'honeycombs', info ? [spec] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = useMemo<Group | null>(
    () => (list && info ? (list[index] ?? whole(info)) : null),
    [list, index, info],
  );
  const scene = useEngine(
    'scene',
    'films',
    group ? [spec, group.roots, { walls: options.walls }] : null,
  );
  const data = scene.data;
  const shown = scene.current ? data : null;
  const { thickness, reach, colour } = options;

  // The orbits come with the group, the films a little later.
  const orbits = useRef<number[]>([]);
  useEffect(() => {
    if (group) orbits.current = group.orbits;
  }, [group]);
  useEffect(() => {
    if (renderer && data) renderer.show(data, orbits.current);
  }, [renderer, data]);
  useEffect(
    () => renderer?.setLook({ thickness, tinted: colour === 'orbit', reach: reach / 100 }),
    [renderer, thickness, colour, reach],
  );
  useEffect(() => renderer?.setFlow(flow), [renderer, flow]);
  useEffect(() => renderer?.setDrift(drift), [renderer, drift]);
  // Where to go back to from whole mirrors: the foam seen last, or the group's own.
  const [foam, setFoam] = useState(0);

  const set = (patch: Partial<FilmsOptions>) => dispatch({ type: 'films', patch });
  const names = group && info ? rootNames(group as Subgroup, info) : [];
  const round = shown?.geometry === 'spherical';
  const error = groups.error ?? scene.error;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="The mirrors of the group as soap films"
      />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && list && group && (
        <Panel title="Soap films" about={ABOUT_FILMS}>
          {list.length > 0 && (
            <SubgroupList
              groups={list}
              info={info}
              selected={index}
              onSelect={(g) => {
                setFoam(0);
                set({ group: g, walls: 0 });
              }}
            />
          )}
          {data && data.size === names.length && (
            <WallPicker
              names={names}
              orbits={group.orbits}
              walls={data.walls}
              foam={foam}
              onChange={(walls) => {
                if (data.foam) setFoam(data.walls);
                set({ walls });
              }}
            />
          )}
          <Field label="Colour">
            <Segmented
              label="Colour"
              options={[
                {
                  value: 'light',
                  label: 'Light',
                  title: 'Newton’s colours: light mirrored by both faces of a thin film',
                },
                {
                  value: 'orbit',
                  label: 'Weyl orbit',
                  title: 'By the orbit of the Weyl group that the root of the mirror belongs to',
                },
              ]}
              value={colour}
              onChange={(c) => set({ colour: c })}
            />
          </Field>
          <Field label="Thickness" value={`${thickness} nm`}>
            <Slider
              label="Thickness"
              title="How thick the films are: the thinnest are black, thick ones pale"
              value={thickness}
              min={40}
              max={1200}
              step={20}
              onChange={(v) => set({ thickness: v })}
            />
          </Field>
          {shown && !round && (
            <Field label="Reach" value={`${reach}%`}>
              <Slider
                label="Reach"
                title="How far from the middle films are shown: the space has no end"
                value={reach}
                min={40}
                max={140}
                step={5}
                onChange={(v) => set({ reach: v })}
              />
            </Field>
          )}
          <Toggle
            label="Swirl"
            title="Let the water in the films flow, and their colours with it"
            checked={flow}
            onChange={setFlow}
          />
          <Toggle
            label={round ? 'Turn the 3-sphere' : 'Drift'}
            title={
              round
                ? 'Let the 3-sphere turn by itself: bubbles swell, pass through infinity and return'
                : 'Move through the space by itself, without end'
            }
            checked={drift}
            onChange={setDrift}
          />
        </Panel>
      )}
      {info && group && shown && (
        <Status>
          {colour === 'orbit' && <OrbitLegend info={info} orbits={group.orbits} />}
          {describeFilms(shown, group).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      <Hints>
        Drag to turn · Shift-drag to {round ? 'turn the 3-sphere' : 'move through the space'} ·
        Scroll to zoom · Double-click to reset
      </Hints>
      {hover && shown && group && info && (
        <div
          className={`${views.tooltip} ${styles.tooltip}`}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 440
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <b>{filmText(rootOfFilm(group, hover.word, hover.wall), info)}</b>
          <span>the root of this mirror, an image of {names[hover.wall]}</span>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
