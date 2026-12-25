import { useEffect, useState } from 'react';
import type { AlgebraInfo, Knots } from '../../../engine/api';
import { KnotsRenderer, type BeadHover } from '../../../render/knots/KnotsRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import type { KnotsOptions } from '../../options/knots';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { OrbitLegend } from '../Legend';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_KNOTS } from './about';
import styles from './knots.module.css';
import { PartPicker } from './PartPicker';
import { describeKnots, rootText } from './text';

/** Beads that stand for more roots than this name only the longest of them. */
const NAMED = 3;

/** The orbits of the Coxeter element in two of the planes that it turns. */
export default function KnotsView({ spec, info, options, dispatch }: ViewProps<KnotsOptions>) {
  const [run, setRun] = useState(true);
  const [drift, setDrift] = useState(true);
  const [hover, setHover] = useState<BeadHover | null>(null);
  const [host, renderer] = useRenderer((el) => new KnotsRenderer(el, setHover));
  const scene = useEngine('scene', 'knots', info ? [spec, { pair: options.pair }] : null);
  const data = scene.data;
  const shown = scene.current ? data : null;
  // The panel keeps the planes of the algebra while other knots of it are computed.
  const own = scene.args && specName(scene.args[0]) === specName(spec) ? data : null;
  const lengths = info ? new Set(info.orbits).size : 1;
  const colour = options.colour === 'length' && lengths === 1 ? 'torus' : options.colour;
  const { glass, speed } = options;

  useEffect(() => {
    if (renderer && data) renderer.show(data, { colour, glass });
  }, [renderer, data, colour, glass]);
  useEffect(() => renderer?.setRun(run, speed / 100), [renderer, run, speed]);
  useEffect(() => renderer?.setDrift(drift), [renderer, drift]);

  const set = (patch: Partial<KnotsOptions>) => dispatch({ type: 'knots', patch });
  const turning = own && own.pair[1] >= 0 && own.parts[own.pair[1]].kind === 'turn';
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="The orbits of the Coxeter element as curves in a ball"
      />
      <Progress active={scene.loading} fraction={null} />
      {info && (
        <Panel title="Coxeter knots" about={ABOUT_KNOTS}>
          {own && (
            <Field
              label={info.finite ? 'Two exponents' : 'Two planes'}
              value={info.finite ? `h = ${info.finite.coxeterNumber}` : undefined}
            >
              <PartPicker
                parts={own.parts}
                pair={own.pair}
                coxeterNumber={info.finite?.coxeterNumber ?? null}
                onChange={([i, j]) => set({ pair: 100 * (i + 1) + j + 1 })}
              />
            </Field>
          )}
          <Field label="Colour">
            <Segmented
              label="Colour"
              options={[
                {
                  value: 'torus',
                  label: 'Torus',
                  title: 'Strands on one torus share a colour: the roots there divide alike',
                },
                { value: 'orbit', label: 'Strand', title: 'A colour for every strand' },
                {
                  value: 'length',
                  label: 'Weyl orbit',
                  disabled: lengths === 1,
                  title:
                    lengths === 1
                      ? 'The Weyl group carries every root of this algebra to every other'
                      : 'By the orbit of the Weyl group that the roots belong to',
                },
              ]}
              value={colour}
              onChange={(c) => set({ colour: c })}
            />
          </Field>
          <Toggle
            label={turning === false ? 'Surfaces' : 'Tori'}
            title="Draw the surfaces that carry the strands, as thin glass"
            checked={glass}
            onChange={(on) => set({ glass: on })}
          />
          <Toggle
            label="Run"
            title="Send a light from every root β along the flow to the next, wβ"
            checked={run}
            onChange={setRun}
          />
          <Field label="Speed" value={`${speed}%`}>
            <Slider
              label="Speed"
              title="How fast the lights run"
              value={speed}
              min={10}
              max={300}
              step={10}
              onChange={(v) => set({ speed: v })}
            />
          </Field>
          <Toggle
            label="Turn the 3-sphere"
            title="Let the 3-sphere turn by itself: the inside of the ball flows out and round"
            checked={drift}
            onChange={setDrift}
          />
        </Panel>
      )}
      {info && shown && (
        <Status>
          {colour === 'length' && <OrbitLegend info={info} />}
          {describeKnots(shown, info).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      <Hints>
        Drag to turn the ball · Shift-drag to turn the 3-sphere · Scroll to zoom · Double-click to
        reset
      </Hints>
      {hover && shown && info && <BeadTooltip hover={hover} data={shown} info={info} />}
      {scene.error && <Notice tone="error">{scene.error}</Notice>}
    </>
  );
}

/** The roots that a bead stands for, each with its place on its orbit. */
function BeadTooltip({ hover, data, info }: { hover: BeadHover; data: Knots; info: AlgebraInfo }) {
  const roots = Array.from(data.rootBead, (b, i) => (b === hover.bead ? i : -1)).filter(
    (i) => i >= 0,
  );
  const flip = hover.x > hover.width - 420;
  return (
    <div
      className={`${views.tooltip} ${styles.tooltip}`}
      style={{
        top: hover.y + 14,
        ...(flip ? { right: hover.width - hover.x + 12 } : { left: hover.x + 14 }),
      }}
    >
      {roots.slice(0, NAMED).flatMap((i) => {
        const { name, orbit } = rootText(data, i, info);
        return [<b key={`${i}b`}>{name}</b>, <span key={`${i}s`}>{orbit}</span>];
      })}
      {roots.length > NAMED && <b>and {roots.length - NAMED} more</b>}
    </div>
  );
}
