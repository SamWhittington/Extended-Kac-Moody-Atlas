import { useEffect, useMemo, useRef, useState } from 'react';
import { LehmerRenderer, type StarPick } from '../../../render/lehmer/LehmerRenderer';
import { E_SERIES, seriesIndex } from '../../../spec';
import { Buttons } from '../../controls/Buttons';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Stepper } from '../../controls/Stepper';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { inkAt, spotOf, type LehmerOptions } from '../../options/lehmer';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { Tooltip } from '../Tooltip';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_LEHMER } from './about';
import { describe, memberName, pointName, starText } from './text';

/** Steps offered for a map without a period. */
const MOST = 30;
/** The time that each takes when they run, and how long the drop is seen before the first (ms). */
const BEAT_MS = 750;
const FIRST_MS = 500;
/** Where the ink falls if nobody has chosen a place. */
const FIRST_DROP = inkAt([0.3, -0.35, 0.89]);

/** The Coxeter element of Eₘ as a map of the projective plane, blown up at m points. */
export default function LehmerView({ spec, options, dispatch }: ViewProps<LehmerOptions>) {
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<StarPick | null>(null);
  const set = (patch: Partial<LehmerOptions>) => dispatch({ type: 'lehmer', patch });
  const query = useEngine('scene', 'blowup', [spec]);
  const map = query.data;
  const shown = query.current ? map : null;
  const { ink, run, names } = options;
  const m = seriesIndex(spec) ?? map?.m ?? 4;
  const curved = !!map?.planes[0].cubic;
  const cubic = options.cubic && curved;
  const most = map?.order ?? MOST;
  const steps = Math.min(options.steps, most);
  const count = map?.planes.length ?? 1;
  const signed = run === 'forwards' ? steps : -steps;
  const start = options.plane % count;
  const plane = (((start + signed) % count) + count) % count;

  /** Ink falls into the plane that is shown, and a double-click takes back that of its first click. */
  const before = useRef({ options, playing });
  const drop = (spot: number, play: boolean) => {
    before.current = { options, playing };
    set({ ink: spot, plane, steps: 0 });
    setPlaying(play);
  };
  const handlers = useRef({ drop: (_: number[]) => {}, undo: () => {} });
  useEffect(() => {
    handlers.current = {
      // It runs by itself, but not for those who ask for less motion.
      drop: (p) =>
        drop(inkAt(p), playing || !matchMedia('(prefers-reduced-motion: reduce)').matches),
      undo: () => {
        set(before.current.options);
        setPlaying(before.current.playing);
      },
    };
  });
  const [host, renderer] = useRenderer(
    (el) =>
      new LehmerRenderer(el, {
        hover: setHover,
        drop: (p) => handlers.current.drop(p),
        undo: () => handlers.current.undo(),
      }),
  );

  const spot = useMemo(() => spotOf(ink), [ink]);
  useEffect(() => {
    renderer?.setInk({ spot, plane: start, steps: signed });
  }, [renderer, spot, start, signed]);
  useEffect(() => {
    if (renderer && map) renderer.show(map);
  }, [renderer, map]);
  useEffect(() => {
    const named = names && map ? map.planes[0].points.map((_, i) => pointName(i)) : [];
    renderer?.setLook(named, cubic);
  }, [renderer, map, names, cubic]);
  useEffect(() => {
    if (!playing) return;
    // After a whole period the first step follows; without one the ink runs back together.
    const next = steps < most ? steps + 1 : map?.order ? 1 : 0;
    const step = () => dispatch({ type: 'lehmer', patch: { steps: next } });
    const timer = setTimeout(step, steps ? BEAT_MS : FIRST_MS);
    return () => clearTimeout(timer);
  }, [playing, ink, steps, most, map, dispatch]);

  const text = hover && shown && starText(shown, plane, hover.index);
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="The projective plane as a globe, lit where the map draws it out into threads"
      />
      <Progress active={query.loading} fraction={null} />
      {map && (
        <Panel title="Lehmer’s map" about={ABOUT_LEHMER}>
          <Field label="Points blown up" value={memberName(m)}>
            <Stepper
              label="number of points"
              title="Blow up one more point, which lengthens the diagram by a node: from A₄ through E₈ and on"
              value={m}
              min={4}
              max={E_SERIES.length + 3}
              onChange={(to) => dispatch({ type: 'spec', spec: E_SERIES[to - 4] })}
            />
          </Field>
          <Buttons
            actions={[
              {
                label: playing ? 'Pause' : 'Play',
                title: playing ? 'Hold the ink where it is' : 'Let the map run, step by step',
                onClick: () => (ink ? setPlaying(!playing) : drop(FIRST_DROP, true)),
              },
              {
                label: 'Wipe',
                title: 'Take the ink away',
                disabled: !ink,
                onClick: () => drop(0, false),
              },
            ]}
          />
          <Field label="Steps" value={`${steps} of ${most}`}>
            <Slider
              label="Steps"
              title="How often the map has been applied to the ink"
              value={steps}
              min={0}
              max={most}
              onChange={(k) => set({ steps: k })}
            />
          </Field>
          <Segmented
            label="Direction"
            options={[
              {
                value: 'forwards',
                label: 'Forwards',
                title: 'Apply f: ink runs into the blue threads',
              },
              {
                value: 'backwards',
                label: 'Backwards',
                title: 'Apply the inverse of f: ink runs into the gold threads',
              },
            ]}
            value={run}
            onChange={(r) => set({ run: r })}
          />
          <Toggle
            label="Names"
            title="Write the names p₁ to pₘ beside the points"
            checked={names}
            onChange={(on) => set({ names: on })}
          />
          <Toggle
            label="Cubic"
            title={
              curved
                ? 'Draw the cubic with a cusp through all the points, which the map takes along with them'
                : 'For A₄ the cubic with a cusp that is taken to itself is not real'
            }
            checked={cubic}
            disabled={!curved}
            onChange={(on) => set({ cubic: on })}
          />
        </Panel>
      )}
      {shown && (
        <Status>
          {describe(shown, spec, steps, plane).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      <Hints>Click to drop ink · Drag to turn · Scroll to zoom · Double-click to reset</Hints>
      {hover && text && (
        <Tooltip at={hover}>
          {text.map(([name, ...lines]) => [
            <b key={name}>{name}</b>,
            ...lines.map((line) => (
              <span key={name + line} style={{ display: 'block' }}>
                {line}
              </span>
            )),
          ])}
        </Tooltip>
      )}
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}
