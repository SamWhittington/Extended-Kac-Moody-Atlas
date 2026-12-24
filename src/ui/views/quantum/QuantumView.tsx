import { useEffect, useState } from 'react';
import { QuantumRenderer } from '../../../render/quantum/QuantumRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import type { QuantumOptions } from '../../options/quantum';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { ABOUT } from './about';
import { tableText, waveText } from './text';

/** Standing waves found for every table. */
const LEVELS = 64;

export default function QuantumView({ spec, info, options, dispatch }: ViewProps<QuantumOptions>) {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(10);
  const [host, renderer] = useRenderer((el) => new QuantumRenderer(el));
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const disk = useEngine('info', 'diskScene', group ? [spec, group.roots] : null);
  const drum = useEngine('scene', 'drum', group ? [spec, group.roots, { levels: LEVELS }] : null);

  const level = clamp(options.level);
  const other = clamp(options.other);
  const { mode, angle, pace, look, walls } = options;
  // Table and waves belong together: the previous picture stays until both have come.
  const table = disk.current && drum.current ? disk.data : null;
  const waves = disk.current && drum.current ? drum.data : null;
  useEffect(() => {
    if (renderer && table && waves) renderer.show(table, waves);
  }, [renderer, table, waves]);
  useEffect(() => {
    renderer?.setMotion(
      mode === 'wave'
        ? { mode, level: level - 1 }
        : mode === 'mix'
          ? { mode, level: level - 1, other: other - 1 }
          : { mode, angle, pace },
    );
  }, [renderer, mode, level, other, angle, pace]);
  useEffect(() => renderer?.setPlaying(playing, speed / 10), [renderer, playing, speed]);
  useEffect(() => renderer?.setLook(look === 'density', walls), [renderer, look, walls]);

  const set = (patch: Partial<QuantumOptions>) => dispatch({ type: 'quantum', patch });
  const error = [groups, disk, drum].find((q) => q.error)?.error;
  const empty = list?.length === 0;
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="A standing wave of the billiard, repeated over the plane by reflections"
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || disk.loading || drum.loading} fraction={null} />
      {info && list && !empty && (
        <Panel title="Quantum billiard" about={ABOUT}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g })}
          />
          <Field label="Show">
            <Segmented
              label="Show"
              options={[
                { value: 'wave', label: 'One wave', title: 'A standing wave of the table' },
                {
                  value: 'mix',
                  label: 'Two waves',
                  title:
                    'Two standing waves at once: the sum beats with the difference of their frequencies',
                },
                {
                  value: 'packet',
                  label: 'Packet',
                  title:
                    'A travelling packet, made of all the standing waves; tap the picture to drop one there',
                },
              ]}
              value={mode}
              onChange={(m) => set({ mode: m })}
            />
          </Field>
          {mode !== 'packet' && (
            <Field label="Energy level" value={level}>
              <Slider
                label="Energy level"
                title="Which standing wave, counted from the lowest energy"
                value={level}
                min={1}
                max={LEVELS}
                onChange={(n) => set({ level: n })}
              />
            </Field>
          )}
          {mode === 'mix' && (
            <Field label="Second level" value={other}>
              <Slider
                label="Second level"
                title="The standing wave added to the first"
                value={other}
                min={1}
                max={LEVELS}
                onChange={(n) => set({ other: n })}
              />
            </Field>
          )}
          {mode === 'packet' && (
            <>
              <Field label="Direction" value={`${angle}°`}>
                <Slider
                  label="Direction"
                  title="The direction in which the packet leaves, in degrees"
                  value={angle}
                  min={0}
                  max={359}
                  onChange={(a) => set({ angle: a })}
                />
              </Field>
              <Field label="Fineness" value={`${pace}%`}>
                <Slider
                  label="Fineness"
                  title="How short the waves of the packet are: shorter ones make a smaller packet that keeps closer to the path of the ball"
                  value={pace}
                  min={0}
                  max={100}
                  onChange={(p) => set({ pace: p })}
                />
              </Field>
            </>
          )}
          {mode !== 'wave' && (
            <>
              <Toggle label="Play" title="Let time run" checked={playing} onChange={setPlaying} />
              <Field label="Speed" value={`${(speed / 10).toFixed(1)}×`}>
                <Slider
                  label="Speed"
                  title="How fast time runs"
                  value={speed}
                  min={1}
                  max={30}
                  onChange={setSpeed}
                />
              </Field>
            </>
          )}
          <Field label="Colour">
            <Segmented
              label="Colour"
              options={[
                { value: 'wave', label: 'Sign', title: 'The wave: red and blue are its two signs' },
                {
                  value: 'density',
                  label: 'Density',
                  title: 'The square of the wave: where the particle is likely to be found',
                },
              ]}
              value={look}
              onChange={(l) => set({ look: l })}
            />
          </Field>
          <Toggle
            label="Walls"
            title="Draw the walls of the table and their images, in the colours of the Weyl orbits"
            checked={walls}
            onChange={(on) => set({ walls: on })}
          />
        </Panel>
      )}
      {info && group && waves && (
        <Status>
          <span>{waveText(waves, group, options.mode, level, other)}</span>
          <span>{tableText(group)}</span>
        </Status>
      )}
      {!empty && (
        <Hints>
          {mode === 'packet' && 'Tap to drop a packet · '}Drag to move · Shift-drag to rotate ·
          Scroll to zoom · Double-click to reset
        </Hints>
      )}
      {empty && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle to serve
          as a table.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

const clamp = (level: number) => Math.min(Math.max(level, 1), LEVELS);
