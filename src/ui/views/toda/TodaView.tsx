import { useEffect, useMemo, useState } from 'react';
import { TodaRenderer, type Direction } from '../../../render/toda/TodaRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { useEngine } from '../../engine';
import { algebraName } from '../../format';
import { SPEED, type TodaOptions } from '../../options/toda';
import { FactList, Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT } from './about';
import { MassSpectrum } from './MassSpectrum';
import { facts, massName, rootLabels } from './text';
import styles from './TodaView.module.css';

/** Waves of the Toda field theory of the algebra, simulated live. */
export default function TodaView({ spec, info, options, dispatch }: ViewProps<TodaOptions>) {
  const [time, setTime] = useState(0);
  const [host, renderer] = useRenderer((el) => new TodaRenderer(el, setTime));
  // Where less motion is asked for, time stands still until it is let go.
  const [calm, setCalm] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const playing = options.play && !calm;
  const query = useEngine('scene', 'toda', [spec]);
  const model = query.data;
  // The model names no algebra: say what it is of only once it answers the selection.
  const shown = query.current ? model : null;
  const names = useMemo(() => (shown && info ? rootLabels(shown, info) : null), [shown, info]);
  const { drop } = options;
  const choices = drop === 'root' ? (model?.fields ?? 0) + 1 : (model?.fields ?? 1);
  const which = Math.min(options.which, choices - 1);
  const speed = Math.min(Math.max(options.speed, SPEED.min), SPEED.max);

  useEffect(() => renderer?.setPlaying(playing), [renderer, playing]);
  // The direction comes before the model it is a direction of, so that the first drops have it.
  useEffect(() => {
    const direction: Direction = drop === 'wheel' ? { kind: drop } : { kind: drop, index: which };
    renderer?.setDirection(direction);
  }, [renderer, drop, which]);
  useEffect(() => {
    if (renderer && model) renderer.show(model);
  }, [renderer, model]);
  useEffect(() => renderer?.setSpeed(speed / 100), [renderer, speed]);

  const set = (patch: Partial<TodaOptions>) => dispatch({ type: 'toda', patch });
  const items = useMemo(() => (shown ? facts(shown, spec) : []), [shown, spec]);
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label={`Waves of the Toda field theory of ${specName(spec)}`}
      />
      <Progress active={query.loading} fraction={null} />
      <Panel title="Toda waves" about={ABOUT}>
        <div className={styles.buttons}>
          <button
            type="button"
            className={styles.play}
            title={playing ? 'Hold the waves still' : 'Let time pass'}
            onClick={() => {
              setCalm(false);
              set({ play: !playing });
            }}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className={styles.play}
            title="Still water, and the first drops again"
            onClick={() => renderer?.restart()}
          >
            Restart
          </button>
        </div>
        <Field label="Drops">
          <Segmented
            label="Drops"
            options={[
              {
                value: 'wheel',
                label: 'Plane',
                title: 'Each drop pushes the field another way in the Coxeter plane',
              },
              { value: 'root', label: 'Root', title: 'Drops along one of the roots αᵢ' },
              {
                value: 'mass',
                label: 'Particle',
                title: 'Drops of one particle, of a single mass',
              },
            ]}
            value={drop}
            onChange={(d) => set({ drop: d, which: 0 })}
          />
        </Field>
        {drop === 'root' && names && (
          <Field label="Root" value={names[which]}>
            <Slider
              label="Root"
              title="The root along which a drop pushes the field"
              value={which}
              min={0}
              max={names.length - 1}
              onChange={(k) => set({ which: k })}
            />
          </Field>
        )}
        <Field label="Speed" value={`${speed / 100}×`}>
          <Slider
            label="Speed"
            title="How fast time passes: at 1× a wave of light crosses the picture in 27 seconds"
            value={speed}
            min={SPEED.min}
            max={SPEED.max}
            step={SPEED.step}
            onChange={(s) => set({ speed: s })}
          />
        </Field>
        {shown && (
          <Field label="Masses" value="over the lightest">
            <MassSpectrum
              model={shown}
              selected={drop === 'mass' ? which : null}
              onSelect={(k) => set({ drop: 'mass', which: k })}
            />
          </Field>
        )}
        <FactList items={items} />
      </Panel>
      {shown && (
        <Status>
          <span>
            {shown.fields} {shown.fields > 1 ? 'fields' : 'field'} of {algebraName(spec)}
            {drop === 'root' && names && ` · drops along ${names[which]}`}
            {drop === 'mass' &&
              ` · drops of ${massName(which)} = ${shown.masses[which].toFixed(4)}`}
          </span>
          <span>t = {time.toFixed(1)}</span>
        </Status>
      )}
      <Hints>Click to let a drop fall · Drag to draw with them · Double-click to start again</Hints>
      {renderer && !renderer.supported && (
        <Notice tone="error">
          The waves are computed on the graphics card, in textures of floating-point numbers, which
          this browser does not offer.
        </Notice>
      )}
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}
