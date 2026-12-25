import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Sponge } from '../../../engine/api';
import { SpongeRenderer, type SpongeHover } from '../../../render/sponge/SpongeRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { clamped, FILL, HEIGHT, SCALE, type SpongeOptions } from '../../options/sponge';
import { FactList, Hints, Notice, Panel, Progress, Status } from '../Chrome';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { ABOUT_SPONGE } from './about';
import own from './sponge.module.css';
import { SpongeTooltip } from './SpongeTooltip';
import {
  facts,
  levelText,
  moduleNames,
  partsText,
  shapeText,
  sliceNames,
  sliceTitle,
  subject,
} from './text';

/** Level surfaces of a character, or of a theta function, on a torus of dimension 3. */
export default function SpongeView({ spec, options, dispatch }: ViewProps<SpongeOptions>) {
  const [flood, setFlood] = useState(false);
  const [drift, setDrift] = useState(true);
  const [hover, setHover] = useState<SpongeHover | null>(null);
  const set = (patch: Partial<SpongeOptions>) => dispatch({ type: 'sponge', patch });
  const fill = clamped(options.fill, FILL);
  const height = clamped(options.height, HEIGHT);
  const scale = clamped(options.scale, SCALE);
  const report = useRef<(level: number) => void>(() => {});
  useEffect(() => {
    report.current = (level) => {
      if (Math.round(level) !== fill) set({ fill: Math.round(level) });
    };
  });
  const [host, renderer] = useRenderer(
    (el) => new SpongeRenderer(el, { flood: (x) => report.current(x), hover: setHover }),
  );
  const finite = spec.ext === null;
  const query = useEngine('scene', 'sponge', [
    spec,
    { slice: options.group, module: options.module, height: finite ? 0 : height },
  ]);
  const data = query.data;
  // The representations are those of one algebra: another begins with its own first one.
  const name = specName(spec);
  const last = useRef(name);
  useEffect(() => {
    if (last.current === name) return;
    last.current = name;
    dispatch({ type: 'sponge', patch: { module: 0 } });
  }, [name, dispatch]);

  useEffect(() => {
    if (renderer && data) renderer.show(data);
  }, [renderer, data]);
  const second = options.colour === 'second';
  useEffect(
    () => renderer?.setLook({ fill, scale: scale / 100, second, rings: options.rings }),
    [renderer, fill, scale, second, options.rings],
  );
  useEffect(() => renderer?.setFlood(flood), [renderer, flood]);
  useEffect(() => renderer?.setDrift(drift), [renderer, drift]);

  // What is on the screen may still be of the algebra before.
  const shown = data && query.args && specName(query.args[0]) === name ? data : null;
  const names = shown ? moduleNames(shown, spec) : [];
  const chosen = shown ? names[shown.module].label : '';
  const other = shown ? secondName(shown, names) : '';
  const parts = shown && partsText(shown, chosen);
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="A level surface of the function inside a ball"
      />
      <Progress active={query.loading} fraction={null} />
      <Panel title="Character sponges" about={ABOUT_SPONGE}>
        {shown && shown.modules.length > 1 && (
          <Field label={finite ? 'Representation' : 'Coset'}>
            <div className={own.choices}>
              <Segmented
                label={finite ? 'Representation' : 'Coset'}
                options={names.map(({ label, title }, value) => ({ value, label, title }))}
                value={shown.module}
                onChange={(module) => set({ module })}
              />
            </div>
          </Field>
        )}
        {shown && shown.slices.length > 1 && (
          <Field label="Torus">
            <div className={own.choices}>
              <Segmented
                label="Torus"
                options={shown.slices.map((s, value) => ({
                  value,
                  label: sliceNames(shown.slices)[value],
                  title: sliceTitle(s, spec),
                }))}
                value={shown.slice}
                onChange={(group) => set({ group })}
              />
            </div>
          </Field>
        )}
        <Field label="Solid" value={`${fill}%`}>
          <Slider
            label="Solid"
            title="The share of the torus where the function exceeds the level: the level follows from it"
            value={fill}
            {...FILL}
            onChange={(v) => {
              setFlood(false);
              set({ fill: v });
            }}
          />
        </Field>
        <Toggle
          label="Flood"
          title="Let the level rise and fall by itself"
          checked={flood}
          onChange={setFlood}
        />
        {!finite && (
          <Field label="Height" value={`τ = ${(height / 100).toFixed(2)}i`}>
            <Slider
              label="Height"
              title="The height of τ: down the upper half plane the theta function gathers into balls about the points of the dual lattice"
              value={height}
              {...HEIGHT}
              onChange={(v) => set({ height: v })}
            />
          </Field>
        )}
        <Field label="Scale" value={`${scale}%`}>
          <Slider
            label="Scale"
            title="How much of the torus and its copies the ball holds"
            value={scale}
            {...SCALE}
            step={5}
            onChange={(v) => set({ scale: v })}
          />
        </Field>
        <Field label="Colour walls by">
          <Segmented
            label="Colour walls by"
            options={[
              {
                value: 'depth',
                label: 'Depth',
                title: 'By the distance from the centre of the ball',
              },
              {
                value: 'second',
                label: other || 'Second',
                title: 'By the values of another function on the same torus',
              },
            ]}
            value={options.colour}
            onChange={(colour) => set({ colour })}
          />
        </Field>
        <Toggle
          label="Rings"
          title="Lines on the skin of the ball where the function has round values"
          checked={options.rings}
          onChange={(rings) => set({ rings })}
        />
        <Toggle
          label="Drift"
          title="Let the sponge stream slowly through the ball"
          checked={drift}
          onChange={setDrift}
        />
        {shown && <FactList items={facts(shown, spec)} />}
      </Panel>
      {shown && (
        <Status>
          <span>{subject(shown, spec, chosen, height)}</span>
          {parts && <span>{barred(parts)}</span>}
          <span>{levelText(shown, fill)}</span>
          <span>{shapeText(shown, fill)}</span>
        </Status>
      )}
      <Hints>
        Drag to turn · Shift-drag to move the sponge through the ball · Scroll to zoom ·
        Double-click to reset
      </Hints>
      {hover && shown && <SpongeTooltip hover={hover} data={shown} second={other} />}
      {query.error && <Notice tone="error">{query.error}</Notice>}
    </>
  );
}

/** Numbers followed by a combining macron, which few fonts place well, with a line above. */
const barred = (text: string): ReactNode[] =>
  text.split(/(\d+)\u0304/).map((part, i) =>
    i % 2 ? (
      <span key={i} className={own.bar}>
        {part}
      </span>
    ) : (
      part
    ),
  );

const secondName = (data: Sponge, names: { label: string }[]): string =>
  data.second.of === null ? 'Sum over roots' : `χ of ${names[data.second.of].label}`;
