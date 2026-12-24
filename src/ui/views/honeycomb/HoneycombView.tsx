import { useCallback, useEffect, useState } from 'react';
import type { AlgebraInfo, Honeycomb } from '../../../engine/api';
import { HoneycombRenderer, type Heading } from '../../../render/honeycomb/HoneycombRenderer';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { count } from '../../format';
import type { HoneycombOptions } from '../../options/honeycomb';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { coxeterSymbol } from '../coxeterSymbol';
import { OrbitLegend } from '../Legend';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import views from '../views.module.css';
import { generatorNames, rootNames } from '../words';
import { ABOUT_HONEYCOMB } from './about';
import { FlightPad } from './FlightPad';
import { honeycombName } from './names';
import { RingPicker } from './RingPicker';

const SPACE = {
  hyperbolic: 'hyperbolic 3-space',
  euclidean: 'Euclidean 3-space',
  spherical: 'the 3-sphere',
};

const KEYS: Record<string, Heading> = {
  w: 'forward',
  arrowup: 'forward',
  s: 'back',
  arrowdown: 'back',
  a: 'left',
  arrowleft: 'left',
  d: 'right',
  arrowright: 'right',
  e: 'up',
  q: 'down',
};

/** Flight among the beams of a honeycomb of hyperbolic, Euclidean or spherical 3-space. */
export default function HoneycombView({
  spec,
  info,
  options,
  dispatch,
}: ViewProps<HoneycombOptions>) {
  const [sway, setSway] = useState(true);
  const [host, renderer] = useRenderer((el) => new HoneycombRenderer(el));
  const groups = useEngine('info', 'honeycombs', info ? [spec] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const scene = useEngine('scene', 'honeycomb', group ? [spec, group.roots] : null);
  const data = scene.data;
  const chosen = data ? chosenRing(data, options.ring) : 0;
  const honeycomb = data?.uniform[chosen] ?? null;
  const { axes, ride, speed, beams } = options;

  useEffect(() => {
    if (renderer && data) renderer.show(data, { uniform: chosen, axes, thickness: beams / 100 });
  }, [renderer, data, chosen, axes, beams]);
  useEffect(() => renderer?.setRide(ride), [renderer, ride]);
  useEffect(() => renderer?.setSpeed(speed / 100), [renderer, speed]);
  useEffect(() => renderer?.setSway(sway), [renderer, sway]);
  const hold = useCallback((h: Heading, on: boolean) => renderer?.hold(h, on), [renderer]);
  useFlightKeys(hold);

  const set = (patch: Partial<HoneycombOptions>) => dispatch({ type: 'honeycomb', patch });
  const empty = list?.length === 0;
  const error = groups.error ?? scene.error;
  return (
    <>
      <div
        ref={host}
        className={views.host}
        style={{ visibility: empty ? 'hidden' : 'visible' }}
        role="img"
        aria-label="The honeycomb seen from inside"
      />
      <Progress active={groups.loading || scene.loading} fraction={null} />
      {info && list && group && (
        <Panel title="Honeycombs" about={ABOUT_HONEYCOMB}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g, ring: 0 })}
          />
          {data && honeycomb && scene.current && (
            <Field label="Ringed nodes">
              <RingPicker
                group={group}
                names={rootNames(group, info)}
                uniform={data.uniform}
                ring={honeycomb.ring}
                onChange={(ring) =>
                  set({ ring: ring === data.uniform[data.first].ring ? 0 : ring })
                }
              />
            </Field>
          )}
          <Toggle
            label="Ride the Coxeter axis"
            title="Fly along the axis of the Coxeter element w, which carries the honeycomb to itself: the ride never ends"
            checked={ride}
            onChange={(on) => set({ ride: on })}
          />
          <Field label="Speed" value={`${speed}%`}>
            <Slider
              label="Speed"
              title="How fast you fly, by hand or along the axis"
              value={speed}
              min={10}
              max={300}
              step={10}
              onChange={(v) => set({ speed: v })}
            />
          </Field>
          <Field label="Beams" value={`${beams}%`}>
            <Slider
              label="Beams"
              title="How thick the beams are drawn"
              value={beams}
              min={20}
              max={200}
              step={5}
              onChange={(v) => set({ beams: v })}
            />
          </Field>
          <Toggle
            label="Axes"
            title="The axes of highest symmetry through the faces of the honeycomb, where two mirrors meet"
            checked={axes}
            onChange={(on) => set({ axes: on })}
          />
          <Toggle
            label="Sway"
            title="Drift gently about the place where you are, so that the depth of the scene shows"
            checked={sway}
            onChange={setSway}
          />
        </Panel>
      )}
      {info && group && data && honeycomb && scene.current && (
        <Status>
          <OrbitLegend info={info} orbits={group.orbits} />
          <span>
            W{coxeterSymbol(group.cartan)} acting on {SPACE[data.geometry]}
          </span>
          <span>{describe(honeycomb, honeycombName(group.cartan, honeycomb.ring))}</span>
          {ride && (
            <span>
              w = {data.ride.order.map((i) => generatorNames(group, info)[i]).join('')}{' '}
              {rideText(data, honeycomb)}
            </span>
          )}
        </Status>
      )}
      {!empty && (
        <Hints>
          Drag to look · Scroll or W A S D to fly, Q E down and up · Shift-drag to roll ·
          Double-click to go back to the start
        </Hints>
      )}
      {!empty && <FlightPad hold={hold} />}
      {info && empty && <Notice>{emptyReason(info)}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

/** Index of the honeycomb with these nodes ringed, or of the group's own choice. */
function chosenRing(data: Honeycomb, ring: number): number {
  const k = data.uniform.findIndex((u) => u.ring === ring);
  return k < 0 ? data.first : k;
}

/** Fly with the keyboard, unless the keys are wanted by a control. */
function useFlightKeys(hold: (heading: Heading, on: boolean) => void) {
  useEffect(() => {
    const held = new Set<Heading>();
    const key = (e: KeyboardEvent, on: boolean) => {
      const heading = KEYS[e.key.toLowerCase()];
      if (!heading || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as Element | null;
      if (on && target?.closest('input, select, textarea')) return;
      if (on === held.has(heading)) return;
      if (on) held.add(heading);
      else held.delete(heading);
      hold(heading, on);
    };
    const down = (e: KeyboardEvent) => key(e, true);
    const up = (e: KeyboardEvent) => key(e, false);
    const leave = () => {
      held.forEach((h) => hold(h, false));
      held.clear();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', leave);
    return () => {
      leave();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', leave);
    };
  }, [hold]);
}

function describe(h: Honeycomb['uniform'][number], name: string | null): string {
  const where =
    h.place === 'ideal'
      ? 'the vertices are at infinity'
      : h.place === 'beyond'
        ? 'the beams never meet'
        : h.valence === null
          ? 'infinitely many edges at each vertex'
          : `${count(h.valence)} edges at each vertex`;
  const all = h.vertices && h.edgeCount;
  const size = all ? ` · ${count(h.vertices!)} vertices, ${count(h.edgeCount!)} edges` : '';
  return `${name ? `${name}: ` : ''}${where}${size}`;
}

const degrees = (angle: number) => `${((Math.abs(angle) * 180) / Math.PI).toFixed(1)}°`;

function rideText({ geometry, ride }: Honeycomb, h: Honeycomb['uniform'][number]): string {
  if (geometry === 'hyperbolic')
    return `moves along its axis by log λ = ${ride.length.toFixed(4)}, turning ${degrees(ride.turn)} about it`;
  if (geometry === 'spherical')
    return `moves along a great circle by ${degrees(ride.length)}, turning ${degrees(ride.turn)} about it`;
  const edges = ride.length / (2 * h.edges[0].reach);
  return `moves along its axis by ${edges.toFixed(3)} edges, turning ${degrees(ride.turn)} about it`;
}

function emptyReason(info: AlgebraInfo): string {
  if (info.kind === 'lorentzian' && info.cartan.length === 3)
    return 'This algebra has rank 3: its Weyl group acts on the hyperbolic plane. See the Poincaré disk.';
  return 'A honeycomb of 3-space needs four roots that form a connected diagram, and this algebra has none: choose a higher rank, or extend it.';
}
