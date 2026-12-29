import { useEffect, useMemo, useState } from 'react';
import type { BallState } from '../../../render/landscape/Ball';
import { LandscapeRenderer, MAX_TILT } from '../../../render/landscape/LandscapeRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { algebraName } from '../../format';
import { LANDSCAPE, type LandscapeOptions } from '../../options/landscape';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { rootNames } from '../words';
import { ABOUT } from './about';
import { diverges, hereText, orbitText, sumText, valleyText } from './text';
import { lessMotion } from '../../../render/clock';

/** The largest coupling, in hundredths. */
const STRONGEST = 400;

export default function LandscapeView({
  spec,
  info,
  options,
  dispatch,
}: ViewProps<LandscapeOptions>) {
  const [value, setValue] = useState<number | null>(null);
  const [ball, setBall] = useState<BallState | null>(null);
  // Where less motion is asked for, a ball waits until it is let go.
  const [playing, setPlaying] = useState(() => !lessMotion());
  const [speed, setSpeed] = useState(10);
  const set = (patch: Partial<LandscapeOptions>) => dispatch({ type: 'landscape', patch });
  const [host, renderer] = useRenderer(
    (el) =>
      new LandscapeRenderer(el, {
        onValue: setValue,
        onBall: setBall,
        onTilt: (tilt) => set({ tilt: tilt ?? LANDSCAPE.tilt }),
      }),
  );
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const land = useEngine('scene', 'landscape', group ? [spec, group.roots] : null);
  const ground = land.current ? land.data : null;
  const orbits = land.data?.far.length ?? 0;
  const couplings = useMemo(
    () =>
      [options.g1, options.g2, options.g3]
        .slice(0, orbits)
        .map((g) => Math.min(g, STRONGEST) / 100),
    [options.g1, options.g2, options.g3, orbits],
  );
  const valley = useEngine(
    'scene',
    'valley',
    group && ground ? [spec, group.roots, couplings] : null,
  );
  // While a coupling moves, the last answer for the same slice stands.
  const own = JSON.stringify(valley.args?.slice(0, 2)) === JSON.stringify([spec, group?.roots]);
  const least = own ? (valley.data?.value ?? 0) : (ground?.least ?? 0);
  const tilt = Math.min(options.tilt, MAX_TILT);

  useEffect(() => {
    if (renderer && ground) renderer.show(ground);
  }, [renderer, ground]);
  useEffect(() => {
    if (ground) renderer?.setCouplings(couplings, least);
  }, [renderer, ground, couplings, least]);
  useEffect(() => renderer?.setTilt(tilt), [renderer, tilt]);
  useEffect(() => renderer?.setPlaying(playing, speed / 10), [renderer, playing, speed]);

  const error = [groups, land, valley].find((q) => q.error)?.error;
  const empty = list?.length === 0;
  const names = group && info ? rootNames(group, info) : [];
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="The potential of the real roots as a relief in polished metal: a ridge along each mirror and a bowl in each chamber"
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || land.loading} fraction={null} />
      {info && list && !empty && (
        <Panel title="Potential landscape" about={ABOUT}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g })}
          />
          {land.data &&
            couplings.map((g, k) => (
              <Field
                key={k}
                label="Coupling"
                value={`${orbitText(k, land.data!.orbits, names)}: ${g.toFixed(2)}`}
              >
                <Slider
                  label={`Coupling ${k + 1}`}
                  title="How strongly the mirrors of these roots and their images repel; at 0 their ridges are gone"
                  value={Math.round(100 * g)}
                  min={0}
                  max={STRONGEST}
                  onChange={(n) => set({ [`g${k + 1}`]: n })}
                />
              </Field>
            ))}
          {group?.geometry !== 'spherical' && (
            <Field label="Tilt" value={`${tilt}°`}>
              <Slider
                label="Tilt"
                title="How far the relief leans back, from the view from above to one along the ground"
                value={tilt}
                min={0}
                max={MAX_TILT}
                onChange={(t) => set({ tilt: t })}
              />
            </Field>
          )}
          <Toggle
            label="Play"
            title="Let time run for the ball"
            checked={playing}
            onChange={setPlaying}
          />
          <Field label="Speed" value={`${(speed / 10).toFixed(1)}×`}>
            <Slider
              label="Speed"
              title="How fast time runs for the ball"
              value={speed}
              min={1}
              max={30}
              onChange={setSpeed}
            />
          </Field>
        </Panel>
      )}
      {info && group && ground && (
        <Status>
          <span>{sumText(spec, group)}</span>
          {diverges(spec) && (
            <span>Over all real roots of {algebraName(spec)} the sum diverges</span>
          )}
          {own && <span>{valleyText(valley.data, names)}</span>}
          <span>{hereText(ball, value)}</span>
        </Status>
      )}
      {!empty && (
        <Hints>
          Tap to drop a ball · Drag to move · Shift-drag to turn and tilt · Scroll to zoom ·
          Double-click to reset
        </Hints>
      )}
      {empty && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no slice with three
          mirrors.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
