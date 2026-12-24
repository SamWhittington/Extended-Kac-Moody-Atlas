import { useEffect, useRef, useState } from 'react';
import type { AlgebraInfo, OrbitPacking, Packing } from '../../../engine/api';
import { MarblesRenderer, type Pick } from '../../../render/marbles/MarblesRenderer';
import { headOf, parseSpec, specName } from '../../../spec';
import { ORBIT_COLOURS } from '../../../theme';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { algebraName, count } from '../../format';
import type { MarblesOptions } from '../../options/marbles';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { coxeterSymbol } from '../coxeterSymbol';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { rootNames } from '../words';
import { ABOUT_MARBLES } from './about';

/** About how many balls are listed, or hollows on a sphere: those smaller are a pixel or two wide. */
const BALLS = 26_000;
const HOLLOWS = 40_000;

/** Packings by balls: the orbit of a weight, or the lattice of an affine Weyl group. */
export default function MarblesView({ spec, info, options, dispatch }: ViewProps<MarblesOptions>) {
  const [spin, setSpin] = useState(true);
  const [glide, setGlide] = useState(false);
  const [hover, setHover] = useState<Pick | null>(null);
  const set = (patch: Partial<MarblesOptions>) => dispatch({ type: 'marbles', patch });
  const report = useRef(set);
  useEffect(() => {
    report.current = set;
  });
  const [host, renderer] = useRenderer(
    (el) =>
      new MarblesRenderer(el, {
        hover: setHover,
        shell: (shell) => report.current({ shell }),
        slide: (share) => report.current({ slice: Math.round(100 * share) % 100 }),
      }),
  );
  const curved = info?.kind === 'lorentzian';
  const groups = useEngine('info', 'packings', curved ? [spec] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = curved ? (list?.[index] ?? null) : null;
  const roots = curved ? group?.roots : info ? [] : undefined;
  const scene = useEngine(
    'scene',
    'packing',
    roots ? [spec, roots, { balls: roots.length === 4 ? HOLLOWS : BALLS }] : null,
  );
  const data = scene.data;
  const shown = scene.current ? data : null;
  const shells = shown?.orbit?.shells ?? [];
  const shell = Math.min(options.shell, Math.max(0, shells.length - 1));

  // A new packing opens on the shell chosen by then; a later choice is passed on by itself.
  const opening = useRef(shell);
  useEffect(() => {
    opening.current = options.shell;
  }, [options.shell]);
  useEffect(() => {
    if (renderer && data) renderer.show(data, opening.current);
  }, [renderer, data]);
  const { cut, engraved, colour, slice } = options;
  useEffect(
    () => renderer?.setLook({ cut: cut / 100, engraved, colour }),
    [renderer, cut, engraved, colour],
  );
  useEffect(() => renderer?.setShell(shell), [renderer, shell]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);
  useEffect(() => {
    if (!glide) renderer?.setSlide(slice / 100);
  }, [renderer, slice, glide, data]);
  const moves = (shown?.lattice?.period ?? 0) > 0;
  useEffect(() => renderer?.setGlide(glide && moves), [renderer, glide, moves]);

  const empty = curved && list?.length === 0;
  const error = groups.error ?? scene.error;
  const names = group && info ? weightNames(rootNames(group, info)) : [];
  return (
    <>
      <div
        ref={host}
        className={views.host}
        style={{ visibility: empty ? 'hidden' : 'visible' }}
        role="img"
        aria-label="The packing by marbles"
      />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && !empty && (group || !curved) && (
        <Panel title="Marble packings" about={ABOUT_MARBLES}>
          {list && group && (
            <SubgroupList
              groups={list}
              info={info}
              selected={index}
              onSelect={(g) => set({ group: g, shell: 0 })}
            />
          )}
          {shown?.orbit && shells.length > 1 && (
            <Field label={shown.orbit.rank === 5 ? 'Outer shell' : 'Seen from'}>
              <Segmented
                label="Outer shell"
                options={shells.map((s, i) => ({
                  value: i,
                  label: names[s.node],
                  title: `See the packing from the marble of the weight ${names[s.node]}`,
                }))}
                value={shell}
                onChange={(i) => set({ shell: i })}
              />
            </Field>
          )}
          {shown?.orbit?.rank !== 4 && (
            <Field label="Cut open" value={`${cut}%`}>
              <Slider
                label="Cut open"
                title="Take the small marbles out of the near corner, to see those inside"
                value={cut}
                min={0}
                max={100}
                onChange={(v) => set({ cut: v })}
              />
            </Field>
          )}
          {moves && (
            <>
              <Field label="Slice" value={`${slice}%`}>
                <Slider
                  label="Slice"
                  title="Move the three-dimensional space that cuts the lattice, through one period"
                  value={slice}
                  min={0}
                  max={99}
                  onChange={(v) => {
                    setGlide(false);
                    set({ slice: v });
                  }}
                />
              </Field>
              <Toggle
                label="Glide"
                title="Let the slice move through the lattice by itself"
                checked={glide}
                onChange={setGlide}
              />
            </>
          )}
          {shells.length > 1 && (
            <Field label="Colour">
              <Segmented
                label="Colour"
                options={[
                  { value: 'size', label: 'Size', title: 'From blue for the largest to coral' },
                  {
                    value: 'kind',
                    label: 'Weight',
                    title: 'By the fundamental weight whose image each marble is',
                  },
                ]}
                value={colour}
                onChange={(c) => set({ colour: c })}
              />
            </Field>
          )}
          <Toggle
            label="Engraving"
            title={
              curved
                ? 'The mirrors of the reflections that carry each marble to itself'
                : 'The mirrors through the centre of each marble'
            }
            checked={engraved}
            onChange={(on) => set({ engraved: on })}
          />
          <Toggle
            label="Rotate"
            title="Turn the packing slowly about the vertical axis"
            checked={spin}
            onChange={setSpin}
          />
        </Panel>
      )}
      {info && shown && !empty && (
        <Status>
          {colour === 'kind' && shells.length > 1 && (
            <div className={views.legend}>
              {shells.map((s, i) => (
                <span key={s.node}>
                  <i style={{ background: ORBIT_COLOURS[i % ORBIT_COLOURS.length] }} />
                  W·
                  {names[s.node]}
                </span>
              ))}
            </div>
          )}
          {describe(shown, group && coxeterSymbol(group.cartan), info).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </Status>
      )}
      {!empty && (
        <Hints>
          Drag to turn · Scroll to zoom
          {curved ? ', without end · Click a marble to turn the packing about it' : ''} ·
          Double-click to reset
        </Hints>
      )}
      {hover && shown && (
        <div
          className={views.tooltip}
          style={{
            top: hover.y + 14,
            ...(hover.x > hover.width - 260
              ? { right: hover.width - hover.x + 12 }
              : { left: hover.x + 14 }),
          }}
        >
          <Marble data={shown} index={hover.index} names={names} />
        </div>
      )}
      {info && empty && <Notice>{emptyReason(info)}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

/** ω₋₂ for the weight dual to α₋₂; ω of β₁ written ω(β₁). */
const weightNames = (roots: string[]) =>
  roots.map((r) => (r[0] === 'α' ? `ω${r.slice(1)}` : `ω(${r})`));

function Marble({ data, index, names }: { data: Packing; index: number; names: string[] }) {
  if (data.orbit) {
    const name = names[data.orbit.node[index]];
    const length = data.orbit.length[index];
    return (
      <>
        <b>{length ? `w ${name}` : name}</b>
        <span>
          {length ? `the image of the weight by a word of length ${length}` : 'the weight itself'}
        </span>
      </>
    );
  }
  const norm = 2 * data.lattice!.shell[index];
  return (
    <>
      <b>|λ|² = {norm}</b>
      <span>
        {norm === 0
          ? 'the central marble'
          : norm === 2
            ? 'touches the central marble'
            : 'a point of the lattice'}
      </span>
    </>
  );
}

function describe(data: Packing, symbol: string | null, info: AlgebraInfo): string[] {
  if (data.orbit) return describeOrbit(data.orbit, symbol!);
  const l = data.lattice!;
  const spec = algebraName(headOf(parseSpec(info.name)!));
  const lines = [
    `The lattice of translations of the affine Weyl group over ${spec}, of dimension ${l.dimension}`,
    `Each marble touches ${count(l.kissing)} others${l.dimension > 3 ? `, ${l.kissingInSpan} of them in the slice` : ''}`,
  ];
  return lines;
}

function describeOrbit(o: OrbitPacking, symbol: string): string[] {
  return [
    o.rank === 5
      ? `W${symbol} packs balls in space · ${count(o.count)} marbles`
      : `W${symbol} packs disks on a sphere, a hollow cut along each · ${count(o.count)} hollows`,
  ];
}

function emptyReason(info: AlgebraInfo): string {
  return info.cartan.length === 3
    ? 'This algebra has rank 3: its weights would pack arcs of a circle. Marbles need rank 4 or more.'
    : 'No reflection groups whose weights pack balls were found among the roots of small height.';
}
