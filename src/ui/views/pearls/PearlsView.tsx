import { useEffect, useRef, useState } from 'react';
import { MarblesRenderer, type Pick } from '../../../render/marbles/MarblesRenderer';
import { PEARL_KINDS } from '../../../render/pearls/setting';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { SIZE, type PearlsOptions } from '../../options/pearls';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { ABOUT_PEARLS } from './about';
import { cuspNames, describe, nullRoot } from './text';

/** The horoballs of the null roots as pearls in a ball of glass. */
export default function PearlsView({ spec, info, options, dispatch }: ViewProps<PearlsOptions>) {
  const [spin, setSpin] = useState(true);
  const [breathe, setBreathe] = useState(false);
  const [hover, setHover] = useState<Pick | null>(null);
  const set = (patch: Partial<PearlsOptions>) => dispatch({ type: 'pearls', patch });
  const { cut, engraved, colour } = options;
  const size = Math.min(Math.max(options.size, SIZE.min), SIZE.max);
  const report = useRef({ shell: (_: number) => {}, size: (_: number) => {} });
  useEffect(() => {
    report.current = {
      shell: (cusp) => set({ cusp }),
      size: (share) => {
        const next = Math.round(100 * share);
        if (next !== size) set({ size: next });
      },
    };
  });
  const [host, renderer] = useRenderer(
    (el) =>
      new MarblesRenderer(el, {
        hover: setHover,
        shell: (k) => report.current.shell(k),
        slide: () => {},
        size: (share) => report.current.size(share),
      }),
  );
  const groups = useEngine('info', 'cuspGroups', info ? [spec] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'pearls', group ? [spec, group.roots] : null);
  const data = scene.data;
  const shown = scene.current && group ? data : null;
  const cusp = Math.min(options.cusp, Math.max(0, (shown?.cusps.length ?? 1) - 1));

  // A new group opens on the cusp chosen by then; a later choice is passed on by itself.
  const opening = useRef(cusp);
  useEffect(() => {
    opening.current = options.cusp;
  }, [options.cusp]);
  useEffect(() => {
    if (renderer && data) renderer.showPearls(data, opening.current);
  }, [renderer, data]);
  useEffect(
    () => renderer?.setLook({ cut: cut / 100, engraved, colour }),
    [renderer, cut, engraved, colour],
  );
  useEffect(() => renderer?.setSize(size / 100), [renderer, size]);
  useEffect(() => renderer?.setShell(cusp), [renderer, cusp]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);
  useEffect(() => renderer?.setBreath(breathe), [renderer, breathe]);

  const finite = info?.kind === 'finite';
  const error = groups.error ?? scene.error;
  const kinds = shown ? cuspNames(shown.cusps) : [];
  return (
    <>
      <div
        ref={host}
        className={views.host}
        style={{ visibility: finite ? 'hidden' : 'visible' }}
        role="img"
        aria-label="The horoballs of the null roots as pearls in a ball of glass"
      />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && list && group && (
        <Panel title="Pearls" about={ABOUT_PEARLS}>
          {list.length > 1 && (
            <SubgroupList
              groups={list}
              info={info}
              selected={index}
              onSelect={(g) => set({ group: g, cusp: 0 })}
            />
          )}
          {kinds.length > 1 && (
            <Field label="Seen from">
              <Segmented
                label="Seen from"
                options={kinds.map((name, value) => ({
                  value,
                  label: name,
                  title: `Set a pearl with the tiling of ${name} at the back, facing the cut`,
                }))}
                value={cusp}
                onChange={(k) => set({ cusp: k })}
              />
            </Field>
          )}
          <Field label="Size" value={`${size}%`}>
            <Slider
              label="Size"
              title="The horoballs swell together: at 100% the first ones touch, and beyond they merge"
              value={size}
              {...SIZE}
              onChange={(v) => {
                setBreathe(false);
                set({ size: v });
              }}
            />
          </Field>
          <Toggle
            label="Breathe"
            title="Let the pearls swell from beads until they touch, and shrink again"
            checked={breathe}
            onChange={setBreathe}
          />
          {shown?.kind !== 'necklace' && (
            <Field label="Cut open" value={`${cut}%`}>
              <Slider
                label="Cut open"
                title={
                  shown?.kind === 'single'
                    ? 'Cut a corner out of the pearl, to see the layers within'
                    : 'Take the small pearls out of the near corner, to see those inside'
                }
                value={cut}
                min={0}
                max={100}
                onChange={(v) => set({ cut: v })}
              />
            </Field>
          )}
          {shown?.kind !== 'single' && (
            <Field label="Colour">
              <Segmented
                label="Colour"
                options={[
                  {
                    value: 'size',
                    label: 'Size',
                    title: 'Dark for the largest pearls, pale for small',
                  },
                  {
                    value: 'kind',
                    label: 'Cusp',
                    title: 'By the kind of cusp that each pearl sits at',
                  },
                ]}
                value={colour}
                onChange={(c) => set({ colour: c })}
              />
            </Field>
          )}
          <Toggle
            label="Inlay"
            title="The mirrors that carry each pearl to itself: a flat tiling, drawn in gold"
            checked={engraved}
            onChange={(on) => set({ engraved: on })}
          />
          <Toggle
            label="Rotate"
            title="Turn the ball slowly about the vertical axis"
            checked={spin}
            onChange={setSpin}
          />
        </Panel>
      )}
      {info && shown && group && (
        <Status>
          {colour === 'kind' && kinds.length > 1 && (
            <div className={views.legend}>
              {kinds.map((name, i) => (
                <span key={name}>
                  <i style={{ background: PEARL_KINDS[i] }} />
                  {name}
                </span>
              ))}
            </div>
          )}
          {describe(shown, group, info, size).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      {!finite && (
        <Hints>
          Drag to turn · Scroll to zoom
          {shown && shown.kind !== 'single'
            ? ', without end · Click a pearl to bring it to the front'
            : ''}{' '}
          · Double-click to reset
        </Hints>
      )}
      {hover && shown && group && info && hover.index < shown.orbit.count && (
        <div
          className={views.tooltip}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 620
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <b>{nullRoot(shown, group, info, hover.index)}</b>
          <span>
            {shown.kind === 'single'
              ? hover.index
                ? 'the pearl of 3δ, within that of δ'
                : 'the null root δ, which every reflection fixes'
              : shown.orbit.length[hover.index]
                ? `a null root, the image of the first by a word of length ${shown.orbit.length[hover.index]}`
                : 'the null root of a vertex of the chamber'}
          </span>
        </div>
      )}
      {finite && (
        <Notice>
          A finite algebra has no null roots: its form is positive on every root. Choose its affine
          algebra, whose null root δ is a single pearl, or an extension, which has infinitely many.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
