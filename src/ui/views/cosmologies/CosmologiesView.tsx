import { useEffect, useRef, useState } from 'react';
import {
  CosmologiesRenderer,
  type KnotHover,
} from '../../../render/cosmologies/CosmologiesRenderer';
import { colourOf } from '../../../render/cosmologies/setting';
import { eraAt } from '../../../render/cosmologies/table';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { erasOf, type CosmologiesOptions } from '../../options/cosmologies';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_COSMOLOGIES } from './about';
import styles from './cosmologies.module.css';
import { ErasEditor } from './ErasEditor';
import { TableCard } from './TableCard';
import { describeKnot, erasText, knotText, placeText } from './text';

/** Periodic trajectories of the billiard as knots about a trefoil. */
export default function CosmologiesView({
  spec,
  info,
  options,
  dispatch,
}: ViewProps<CosmologiesOptions>) {
  const [run, setRun] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hover, setHover] = useState<KnotHover | null>(null);
  const [era, setEra] = useState(0);
  const set = (patch: Partial<CosmologiesOptions>) => dispatch({ type: 'cosmologies', patch });
  const choose = (eras: number[]) => set({ eras: Number(eras.join('')) });
  const eras = erasOf(options);
  const { others, speed } = options;
  const table = useEngine('info', 'cosmologies', info ? [spec] : null);
  const scene = useEngine('scene', 'cosmology', info ? [spec, eras] : null);
  const [data, knot] = [table.data, scene.data];

  const tick = useRef<(time: number) => void>(() => {});
  const on = useRef({ choose, time: (_: number) => {} });
  useEffect(() => {
    on.current = {
      choose,
      time: (time) => {
        tick.current(time);
        if (knot) setEra(eraAt(knot, time) % eras.length);
      },
    };
  });
  const [host, renderer] = useRenderer(
    (el) =>
      new CosmologiesRenderer(el, {
        hover: setHover,
        choose: (next) => on.current.choose(next),
        time: (time) => on.current.time(time),
      }),
  );
  useEffect(() => {
    if (renderer && data) renderer.setOthers(data.shortest, others);
  }, [renderer, data, others]);
  useEffect(() => {
    if (renderer && knot) renderer.show(knot);
  }, [renderer, knot]);
  useEffect(() => renderer?.setRun(run, speed / 100), [renderer, run, speed]);

  const shown = scene.current && info ? knot : null;
  const error = table.error ?? scene.error;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="Periodic trajectories of the billiard as knots about a golden trefoil"
      />
      <Progress active={table.loading || scene.loading} fraction={null} />
      {data && knot && (
        <TableCard data={data} knot={knot} colour={colourOf(knot.length)} tickRef={tick} />
      )}
      {info && (
        <Panel title="Knotted cosmologies" about={ABOUT_COSMOLOGIES}>
          <Field label="Eras" value="epochs in each">
            <ErasEditor eras={eras} current={era} onChange={choose} />
          </Field>
          {data && (
            <Field label="Shortest">
              <div className={styles.chips} role="group" aria-label="Shortest trajectories">
                {data.shortest.map((k) => (
                  <button
                    key={k.eras.join()}
                    type="button"
                    aria-pressed={turnsOf(k.eras).includes(knot?.eras.join() ?? '')}
                    title={`The eras ${erasText(k.eras)}: ${knotText(k)}`}
                    onClick={() => choose(k.eras)}
                  >
                    <i style={{ background: colourOf(k.length) }} />
                    {k.eras.join(' ')}
                  </button>
                ))}
              </div>
            </Field>
          )}
          <Field
            label="Others"
            value={others > 1 ? `the ${others} shortest` : others ? 'the shortest' : 'none'}
          >
            <Slider
              label="Others"
              title="Draw the knots of so many of the shortest trajectories as threads"
              value={others}
              min={0}
              max={data?.shortest.length ?? others}
              onChange={(n) => set({ others: n })}
            />
          </Field>
          <Toggle
            label="Run"
            title="Let the bead run along the knot, and the ball in the triangle with it"
            checked={run}
            onChange={setRun}
          />
          <Field label="Speed" value={`${speed}%`}>
            <Slider
              label="Speed"
              title="How fast the bead and the ball run"
              value={speed}
              min={10}
              max={400}
              step={10}
              onChange={(v) => set({ speed: v })}
            />
          </Field>
        </Panel>
      )}
      {info && data && table.current && shown && (
        <Status>
          {[placeText(data, spec, info), ...describeKnot(shown)].map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      <Hints>
        Drag to turn the ball · Shift-drag to turn the 3-sphere · Scroll to zoom · Click a thread to
        tie its knot · Double-click to reset
      </Hints>
      {hover && (
        <div
          className={views.tooltip}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 420
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <b>Eras {erasText(hover.knot.eras)}</b>
          <span>{knotText(hover.knot)}</span>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

/** The sequences that repeat to the same trajectory, or to its mirror image. */
const turnsOf = (eras: number[]) =>
  eras.map((_, k) => [...eras.slice(k), ...eras.slice(0, k)].join());
