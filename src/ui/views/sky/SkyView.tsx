import { useEffect, useMemo, useRef, useState } from 'react';
import { SkyRenderer, type StarPick } from '../../../render/sky/SkyRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { SPEED, type SkyOptions } from '../../options/sky';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_SKY } from './about';
import styles from './sky.module.css';
import { flightText, linesText, skyText, speedText, starText } from './text';

const rapidityOf = (percent: number) => Math.atanh(Math.min(percent, SPEED.max) / 100);

/** The null roots as the stars that an observer sees who moves through the root lattice. */
export default function SkyView({ spec, info, options, dispatch }: ViewProps<SkyOptions>) {
  const { speed, lines } = options;
  const [spin, setSpin] = useState(true);
  const [fly, setFly] = useState(false);
  const [rapidity, setRapidity] = useState(rapidityOf(speed));
  const [hover, setHover] = useState<StarPick | null>(null);
  const rest = useRef(() => dispatch({ type: 'sky', patch: { speed: 0 } }));
  const [host, renderer] = useRenderer(
    (el) =>
      new SkyRenderer(el, {
        hover: setHover,
        travel: setRapidity,
        steer: () => setFly(false),
        rest: rest.current,
      }),
  );
  const groups = useEngine('info', 'cuspGroups', info ? [spec] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'sky', group ? [spec, group.roots] : null);
  const data = scene.data;
  const shown = scene.current && group ? data : null;

  // A new sky opens at the speed chosen by then; a later choice is passed on by itself.
  const opening = useRef(speed);
  useEffect(() => {
    if (renderer && data) renderer.show(data, rapidityOf(opening.current));
  }, [renderer, data]);
  useEffect(() => {
    opening.current = speed;
    renderer?.setRapidity(rapidityOf(speed));
  }, [renderer, speed]);
  useEffect(() => renderer?.setLines(lines), [renderer, lines]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);
  useEffect(() => renderer?.setFlight(fly), [renderer, fly]);

  const finite = info?.kind === 'finite';
  const error = groups.error ?? scene.error;
  // It stays as it is while the speed changes.
  const choice = useMemo(
    () =>
      info?.kind === 'lorentzian' &&
      list && (
        <SubgroupList
          groups={list}
          info={info}
          selected={index}
          onSelect={(g) => dispatch({ type: 'sky', patch: { group: g } })}
        />
      ),
    [info, list, index, dispatch],
  );
  const star = hover && shown && group && info ? starText(hover, group, info) : null;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        style={{ visibility: finite ? 'hidden' : 'visible' }}
        role="img"
        aria-label="The null roots as stars in the sky of a moving observer"
      />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && group && (
        <Panel title="Lattice sky" about={ABOUT_SKY}>
          {choice}
          <Field label="Speed" value={speedText(rapidity)}>
            <Slider
              label="Speed"
              title="The speed of the observer against the start: stars crowd towards the way one goes and turn blue"
              value={Math.min(SPEED.max, Math.round(100 * Math.tanh(rapidity)))}
              {...SPEED}
              onChange={(v) => {
                dispatch({ type: 'sky', patch: { speed: v } });
                renderer?.setRapidity(rapidityOf(v));
              }}
            />
          </Field>
          <Toggle
            label="Constellations"
            title={
              shown?.product === null
                ? 'A single star has no other to be joined to'
                : 'Join the pairs of null roots whose product is the largest: their horoballs are nearest to each other'
            }
            checked={lines}
            disabled={shown?.product === null}
            onChange={(on) => dispatch({ type: 'sky', patch: { lines: on } })}
          />
          <Toggle
            label="Accelerate for ever"
            title={
              shown?.flight === null
                ? 'The Coxeter element of an affine algebra has no axis to fly along'
                : 'Gain speed along the axis of the Coxeter element: after each step of it the stars stand as before'
            }
            checked={fly}
            disabled={shown?.flight === null}
            onChange={setFly}
          />
          <Toggle label="Rotate" title="Look round slowly" checked={spin} onChange={setSpin} />
        </Panel>
      )}
      {shown && group && info && (
        <Status>
          {skyText(shown, group, info).map((line) => (
            <span key={line}>{line}</span>
          ))}
          {lines && shown.product !== null && <span>{linesText(shown)}</span>}
          {fly && shown.flight && <span>{flightText(shown)}</span>}
          <span>
            Speed {speedText(rapidity)} against the start · rapidity {rapidity.toFixed(2)}
          </span>
        </Status>
      )}
      {!finite && (
        <Hints>
          Drag to look round · Scroll to fly from a star or to it · Double-click to rest
        </Hints>
      )}
      {hover && star && (
        <>
          <div
            className={styles.ring}
            style={{
              left: hover.x,
              top: hover.y,
              width: 2 * hover.radius,
              height: 2 * hover.radius,
            }}
          />
          <div
            className={views.tooltip}
            style={{
              top: hover.y + hover.radius + 8,
              ...(hover.x > hover.width - 620
                ? { right: hover.width - hover.x + 8 }
                : { left: hover.x + 8 }),
            }}
          >
            <b>{star[0]}</b>
            <span>{star[1]}</span>
          </div>
        </>
      )}
      {finite && (
        <Notice>
          A finite algebra has no null roots and no direction of time: its form is positive. Choose
          its affine algebra, whose null root δ is a single star, or an extension, which has a whole
          sky of them.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
