import { useEffect, useMemo, useState } from 'react';
import { wallColour } from '../../../render/time/palette';
import { TimeRenderer, type TimeHover, type Wanted } from '../../../render/time/TimeRenderer';
import { parseSpec, specName } from '../../../spec';
import { Buttons } from '../../controls/Buttons';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { useEngine } from '../../engine';
import { alpha } from '../../format';
import { MAX_START, START_SPEED, type TimeOptions } from '../../options/time';
import { FactList, Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT } from './about';
import { facts, lifetime, wallsInTurn } from './text';
import styles from './time.module.css';
import { TimeTooltip } from './TimeTooltip';
import { useGlide } from './useGlide';
import { usePaced } from './usePaced';

/** The Toda chain of the algebra with time as a complex number. */
export default function TimeView({ spec, info, options, dispatch }: ViewProps<TimeOptions>) {
  const [wanted, setWanted] = useState<Wanted | null>(null);
  const [hover, setHover] = useState<TimeHover | null>(null);
  const [host, renderer] = useRenderer((el) => new TimeRenderer(el, setWanted, setHover));
  const start = Math.min(options.start, MAX_START);
  const speed = Math.min(options.speed, START_SPEED.max);
  const now = { seed: useGlide(start), speed: useGlide(speed / 100) };
  const rough = now.seed !== start || now.speed !== speed / 100;
  const query = usePaced(
    wanted && [parseSpec(wanted.name)!, { ...now, window: wanted.window, rough }],
  );
  const { data, args } = query;
  const name = specName(spec);
  const current = data && args && specName(args[0]) === name ? data : null;
  const { data: resonances, current: known } = useEngine('info', 'resonances', [spec]);

  useEffect(() => renderer?.open(name), [renderer, name]);
  useEffect(() => renderer?.setBrief(rough), [renderer, rough]);
  useEffect(() => {
    if (renderer && current && args) renderer.show(current, args[1].window, args[1].rough);
  }, [renderer, current, args]);

  // The status keeps to finished pictures: a rough one does not follow real time to its end.
  const [settled, setSettled] = useState(current);
  if (current && !args![1].rough && current !== settled) setSettled(current);
  const shown = info && current && settled?.cartan.length === info.labels.length ? settled : null;
  const turns = useMemo(() => shown && wallsInTurn(shown), [shown]);
  const items = useMemo(
    () => (info && known ? facts(resonances, spec, info) : []),
    [info, known, resonances, spec],
  );
  const set = (patch: Partial<TimeOptions>) => dispatch({ type: 'time', patch });
  const wall = (i: number, key: number) => (
    <span key={key}>
      <i style={{ background: wallColour(i) }} />
      {alpha(info!.labels[i])}
    </span>
  );
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label={`The Toda chain of ${name} in complex time`}
      />
      <Progress active={query.loading && !rough} fraction={null} />
      <Panel title="Complex time" about={ABOUT}>
        <Field label="Start" value={`number ${start}`}>
          <Buttons
            actions={[
              {
                label: 'Shuffle',
                title:
                  'Another place and velocity to start from: the poles flow to where they are then',
                disabled: start === MAX_START,
                onClick: () => set({ start: start + 1 }),
              },
              {
                label: 'Back',
                title: 'The start before this one',
                disabled: start === 0,
                onClick: () => set({ start: start - 1 }),
              },
            ]}
          />
        </Field>
        <Field label="Speed at the start" value={`${speed}%`}>
          <Slider
            label="Speed at the start"
            title="The velocity at t = 0: at 0% the ball is let go from rest, and past and future are alike"
            value={speed}
            {...START_SPEED}
            onChange={(s) => set({ speed: s })}
          />
        </Field>
        {info && (
          <Field label="Walls">
            <div className={`${views.legend} ${styles.walls}`}>
              {info.labels.map((_, i) => wall(i, i))}
            </div>
          </Field>
        )}
        <FactList items={items} />
      </Panel>
      {shown && turns && (
        <Status>
          <div className={`${views.legend} ${styles.walls} ${styles.turns}`}>
            Strongest in real time:{turns.before && ' …'}
            {turns.list.map(wall)}
            {turns.after && ' …'}
          </div>
          <span className={styles.turns}>{lifetime(shown)}</span>
        </Status>
      )}
      <Hints>Drag to move · Scroll to zoom · Double-click to reset</Hints>
      {hover && shown && info && <TimeTooltip hover={hover} info={info} />}
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}
