import { useEffect, useMemo, useState } from 'react';
import type { AlgebraInfo } from '../../../engine/api';
import { EnamelRenderer, type EnamelPick } from '../../../render/enamel/EnamelRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { alpha } from '../../format';
import type { EnamelOptions } from '../../options/enamel';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { generatorNames } from '../words';
import { ABOUT_ENAMEL } from './about';
import { diveText, leftOut, limitText, pickText } from './text';

/** The whole Weyl group of an algebra with one or two simple roots, which has no list. */
const wholeGroup = (info: AlgebraInfo) => ({
  roots: info.cartan.map((row, i) => row.map((_, j) => (i === j ? 1 : 0))),
  cartan: info.cartan,
});

/** The sphere at infinity of a reflection group as a jewel, with its limit set in gold. */
export default function EnamelView({ spec, info, options, dispatch }: ViewProps<EnamelOptions>) {
  const [hover, setHover] = useState<EnamelPick | null>(null);
  const [spin, setSpin] = useState(true);
  const [dive, setDive] = useState(false);
  const [host, renderer] = useRenderer((el) => new EnamelRenderer(el, { hover: setHover }));
  const name = specName(spec);
  const three = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const planar = three.args && specName(three.args[0]) === name ? three.data : null;
  const four = useEngine('scene', 'subgroups', info && spec.ext ? [spec, 4] : null);
  const solid = four.args && specName(four.args[0]) === name ? four.data : null;
  const free = useMemo(() => solid?.filter((g) => g.volume === 'infinite') ?? [], [solid]);
  const ready = info !== null && planar !== null && (!spec.ext || solid !== null);
  const choice = free.length > 0 && !!planar?.length;
  const fractal = free.length > 0 && options.mirrors === 'four';
  const list = fractal ? free : (planar ?? []);
  const index = Math.min(options.group, Math.max(0, list.length - 1));
  const group = ready ? (list[index] ?? null) : null;
  const drawn = group ?? (ready ? wholeGroup(info) : null);
  const scene = useEngine('scene', 'enamel', drawn ? [spec, drawn.roots] : null);
  const data = scene.data;
  const shown = scene.current && drawn ? data : null;
  const wild = shown?.limit === 'fractal' || shown?.limit === 'dust';
  const size = useEngine('aside', 'limitDimension', wild && drawn ? [spec, drawn.roots] : null);
  const { palette, engraved } = options;

  useEffect(() => {
    if (renderer && data) renderer.show(data);
  }, [renderer, data]);
  useEffect(() => renderer?.setLook({ palette, engraved }), [renderer, palette, engraved]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);
  const dives = !!data?.dive;
  useEffect(() => renderer?.setDive(dive && dives), [renderer, dive, dives]);

  const set = (patch: Partial<EnamelOptions>) => dispatch({ type: 'enamel', patch });
  const error = three.error ?? four.error ?? scene.error ?? size.error;
  const names = info ? (group ? generatorNames(group, info) : info.labels.map(reflection)) : [];
  const text = hover && shown && drawn ? pickText(hover, shown, drawn, names) : null;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        role="img"
        aria-label="The sphere at infinity in enamel, with the limit set of the group in gold"
      />
      <Progress active={three.loading || four.loading || scene.loading} fraction={null} />
      {info && drawn && (
        <Panel title="Gold and enamel" about={ABOUT_ENAMEL}>
          {choice && (
            <Field label="Mirrors">
              <Segmented
                label="Mirrors"
                options={[
                  {
                    value: 'four',
                    label: 'Four',
                    title: 'Groups of four roots: a fractal of gold',
                  },
                  {
                    value: 'three',
                    label: 'Three',
                    title: 'Groups of three roots: a circle of gold',
                  },
                ]}
                value={options.mirrors}
                onChange={(mirrors) => set({ mirrors, group: 0 })}
              />
            </Field>
          )}
          {list.length > 0 && (
            <SubgroupList
              groups={list}
              info={info}
              selected={index}
              onSelect={(g) => set({ group: g })}
            />
          )}
          <Field label="Enamels">
            <Segmented
              label="Enamels"
              options={[
                { value: 'royal', label: 'Royal', title: 'Blue, green, ivory and crimson' },
                { value: 'garden', label: 'Garden', title: 'Greens, apricot and rose' },
                { value: 'dusk', label: 'Dusk', title: 'Violet, pink and steel blue' },
              ]}
              value={palette}
              onChange={(p) => set({ palette: p })}
            />
          </Field>
          <Toggle
            label="Engraving"
            title="Rays engraved in the ground beneath the enamel, from the middle of each panel"
            checked={engraved}
            onChange={(on) => set({ engraved: on })}
          />
          <Toggle
            label="Rotate"
            title="Turn the jewel slowly about the vertical axis"
            checked={spin}
            onChange={setSpin}
          />
          <Toggle
            label="Dive into the gold"
            title={
              dives
                ? 'Fall towards a limit point along the axis of the Coxeter element, for ever: after each step the picture is the same again'
                : 'Only a group of an extended algebra has a point to fall into for ever'
            }
            checked={dive}
            disabled={!dives}
            onChange={setDive}
          />
        </Panel>
      )}
      {shown && drawn && (
        <Status>
          <span>
            {limitText(drawn.cartan, shown, wild && size.current ? size.data : null)}
            {wild && size.loading && ' · Hausdorff dimension …'}
          </span>
          {dive && shown.dive && <span>{diveText(shown)}</span>}
          {fractal && solid!.length > free.length && (
            <span>{leftOut(solid!.length - free.length)}</span>
          )}
        </Status>
      )}
      <Hints>Drag to turn · Scroll to zoom, without end · Double-click to reset</Hints>
      {hover && text && (
        <div
          className={views.tooltip}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 300
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <b>{text[0]}</b>
          {text.slice(1).map((line) => (
            <span key={line} style={{ display: 'block' }}>
              {line}
            </span>
          ))}
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

const reflection = (label: string) => `s${alpha(label).slice(1)}`;
