import { useEffect, useState } from 'react';
import { MonodromyRenderer } from '../../../render/monodromy/MonodromyRenderer';
import { Chips } from '../../controls/Chips';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { Stepper } from '../../controls/Stepper';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { alpha } from '../../format';
import type { MonodromyOptions } from '../../options/monodromy';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_MONODROMY } from './about';
import { describeSurface, whose } from './text';
import { lessMotion } from '../../../render/clock';

/** The surfaces about the link of a simple singularity, whose monodromy is the Coxeter element. */
export default function MonodromyView({
  spec,
  info,
  options,
  dispatch,
}: ViewProps<MonodromyOptions>) {
  // Where the surface has come to by itself, in degrees; null while it goes where it is told.
  const [here, setHere] = useState<number | null>(null);
  const [host, renderer] = useRenderer((el) => new MonodromyRenderer(el, setHere));
  // Where less motion is asked for, it stands still until it is let go.
  const [calm, setCalm] = useState(() => lessMotion());
  const playing = options.play && !calm;
  const query = useEngine('scene', 'monodromy', info ? [spec] : null);
  const data = query.data;
  const shown = query.current ? data : null;
  const count = data?.loops.length ?? 0;
  const chosen = Math.min(options.loop, count) - 1;
  const cycle = data?.turns.length ?? 1;
  const told = 360 * (options.turns % cycle) + Math.min(options.angle, 360);
  const angle = playing && here !== null ? here : told;
  const turned = Math.floor(angle / 360);
  // A turn just completed by hand is still shown as 360°.
  const turns = playing ? turned : options.turns % cycle;

  useEffect(() => {
    if (renderer && data) renderer.show(data, chosen, options.all);
  }, [renderer, data, chosen, options.all]);
  useEffect(() => renderer?.setPlaying(playing), [renderer, playing]);
  useEffect(() => {
    if (data) renderer?.setAngle(told);
  }, [renderer, data, told]);

  const set = (patch: Partial<MonodromyOptions>) => dispatch({ type: 'monodromy', patch });
  const hold = (patch: Partial<MonodromyOptions> = {}) =>
    set({ play: false, turns, angle: Math.round(angle - 360 * turns), ...patch });
  const play = () => {
    setCalm(false);
    setHere(null);
    set({ play: true });
  };
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="A surface in the 3-sphere, turning about the knot or link that is its edge"
      />
      <Progress active={query.loading} fraction={null} />
      <Panel title="Monodromy surfaces" about={ABOUT_MONODROMY}>
        <Toggle
          label="Turn by itself"
          title="Let the surface turn about its edge"
          checked={playing}
          onChange={(on) => (on ? play() : hold())}
        />
        <Field label="Angle" value={`${Math.round(angle - 360 * turns)}°`}>
          <Slider
            label="Angle"
            title="The angle θ of f on the surface: at 360° it is back where it was"
            value={Math.round(angle - 360 * turns)}
            min={0}
            max={360}
            onChange={(a) => hold({ angle: a })}
          />
        </Field>
        <Field label="Turns completed" value={`back after ${cycle}`}>
          <Stepper
            label="number of turns"
            title={`How often the surface has gone round; after ${cycle} every loop is back`}
            value={turns}
            min={0}
            max={cycle - 1}
            onChange={(t) => hold({ turns: t })}
          />
        </Field>
        <Field label="Loop of a simple root">
          <Chips
            label="Loop"
            options={[
              { value: 0, label: 'None', title: 'No glowing loop' },
              ...Array.from({ length: count }, (_, i) => ({
                value: i + 1,
                label: alpha(String(i + 1)),
                title: `Show the loop on the surface that stands for ${alpha(String(i + 1))}`,
              })),
            ]}
            chosen={[chosen + 1]}
            onChoose={(loop) => set({ loop })}
          />
        </Field>
        <Toggle
          label="All simple roots"
          title="Draw the loops of all the simple roots: two meet once where the diagram joins them, and nowhere otherwise"
          checked={options.all}
          onChange={(all) => set({ all })}
        />
      </Panel>
      {shown && (
        <Status>
          {[...describeSurface(shown, chosen, turned), ...whose(spec, shown.diagram)].map(
            (line) => (
              <span key={line}>{line}</span>
            ),
          )}
        </Status>
      )}
      <Hints>
        Drag to turn it · Shift-drag to turn the 3-sphere · Scroll to zoom · Double-click to reset
      </Hints>
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}
