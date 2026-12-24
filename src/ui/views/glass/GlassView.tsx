import { useEffect, useMemo, useRef, useState } from 'react';
import { GlassRenderer, type Pane } from '../../../render/glass/GlassRenderer';
import { palette } from '../../../render/glass/palette';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import type { GlassOptions } from '../../options/glass';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { generatorNames } from '../words';
import { ABOUT } from './about';
import { AutomatonGraph } from './AutomatonGraph';
import own from './glass.module.css';
import { countText, wordText } from './text';

export default function GlassView({ spec, info, options, dispatch }: ViewProps<GlassOptions>) {
  const [pane, setPane] = useState<Pane | null>(null);
  const pick = useRef<(state: number | null) => void>(() => {});
  const [host, renderer] = useRenderer(
    (el) => new GlassRenderer(el, setPane, (state) => pick.current(state)),
  );
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(options.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const disk = useEngine('scene', 'diskScene', group ? [spec, group.roots] : null);
  const machine = useEngine('scene', 'automaton', group ? [spec, group.roots] : null);
  const table = disk.current && machine.current ? disk.data : null;
  const automaton = disk.current && machine.current ? machine.data : null;

  // The graph whose nodes have the colours: of the states, or of the cone types.
  const cones = options.colour === 'cone';
  const graph = useMemo(() => {
    if (!automaton) return null;
    const { next, positions, conePositions, coneCount } = automaton;
    if (!cones) return { next, positions, colours: palette(next.length / 3, next) };
    const merged = new Int16Array(3 * coneCount).fill(-1);
    next.forEach((to, i) => {
      if (to >= 0) merged[3 * automaton.cones[Math.floor(i / 3)] + (i % 3)] = automaton.cones[to];
    });
    return { next: merged, positions: conePositions, colours: palette(coneCount, merged) };
  }, [automaton, cones]);
  const node = (state: number) => (cones && automaton ? automaton.cones[state] : state);
  const lit = graph && options.lit <= graph.colours.length ? options.lit - 1 : -1;

  const set = (patch: Partial<GlassOptions>) => dispatch({ type: 'glass', patch });
  const toggle = (n: number) => set({ lit: n === lit ? 0 : n + 1 });
  useEffect(() => {
    pick.current = (state) => (state === null ? set({ lit: 0 }) : toggle(node(state)));
  });
  // A state means nothing in the automaton of another algebra.
  const name = specName(spec);
  const last = useRef(name);
  useEffect(() => {
    if (last.current === name) return;
    last.current = name;
    dispatch({ type: 'glass', patch: { lit: 0 } });
  }, [name, dispatch]);

  useEffect(() => {
    if (renderer && table && automaton) renderer.show(table, automaton);
  }, [renderer, table, automaton]);
  useEffect(() => {
    if (!renderer || !automaton || !graph) return;
    const colours = Array.from(automaton.states, (_, k) =>
      graph.colours.length === automaton.states.length
        ? graph.colours[k]
        : graph.colours[automaton.cones[k]],
    );
    renderer.setColours(colours, options.colour);
  }, [renderer, automaton, graph, options.colour]);
  useEffect(() => {
    if (!renderer || !automaton) return;
    const states = Array.from(automaton.states, (_, k) => k);
    renderer.pick(
      lit < 0 ? null : new Set(states.filter((k) => (cones ? automaton.cones[k] : k) === lit)),
    );
  }, [renderer, automaton, lit, cones]);

  const error = [groups, disk, machine].find((q) => q.error)?.error;
  const empty = list?.length === 0;
  const names = group && info ? generatorNames(group, info) : [];
  const here = pane && automaton && pane.state >= 0 ? node(pane.state) : -1;
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="The chambers of the group as panes of glass, coloured by the state of its automaton"
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || disk.loading || machine.loading} fraction={null} />
      {info && list && !empty && (
        <Panel title="Stained glass" about={ABOUT}>
          <Field label="Colour by">
            <Segmented
              label="Colour by"
              options={[
                {
                  value: 'state',
                  label: 'States',
                  title:
                    'The state after a shortest word for the chamber: the small roots it makes negative',
                },
                {
                  value: 'cone',
                  label: 'Cone types',
                  title:
                    'States from which the same words lead on share a colour: the smallest automaton',
                },
                {
                  value: 'region',
                  label: 'Regions',
                  title: 'The regions between the mirrors of the small roots, one for each state',
                },
              ]}
              value={options.colour}
              onChange={(colour) => set({ colour, lit: 0 })}
            />
          </Field>
          <Toggle
            label="Automaton"
            title="Show the automaton as a graph; its ring follows the pane under the pointer"
            checked={options.graph}
            onChange={(on) => set({ graph: on })}
          />
          {options.graph && graph && (
            <div title="A state for each colour, an arrow for each letter that leads on. Click a state to light its panes.">
              <AutomatonGraph {...graph} names={names} at={here} lit={lit} onPick={toggle} />
            </div>
          )}
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g, lit: 0 })}
          />
        </Panel>
      )}
      {info && group && automaton && graph && (
        <Status>
          <span>{countText(group, automaton, options.colour)}</span>
          <span className={own.pane}>
            {here >= 0 ? (
              <>
                <i style={{ background: graph.colours[here] }} />
                {wordText(pane!.word, names, here, options.colour)}
              </>
            ) : lit >= 0 ? (
              <>
                <i style={{ background: graph.colours[lit] }} />
                Lit: {options.colour === 'cone' ? 'cone type' : options.colour} {lit + 1}
              </>
            ) : (
              'Point at a pane to read its word'
            )}
          </span>
        </Status>
      )}
      {!empty && (
        <Hints>
          Tap a pane to light up its like · Drag to move · Shift-drag to rotate · Scroll to zoom ·
          Double-click to reset
        </Hints>
      )}
      {empty && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no triangle group.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}
