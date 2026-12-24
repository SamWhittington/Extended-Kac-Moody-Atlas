import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClusterFan } from '../../../engine/api';
import { ClusterRenderer, type FanHover } from '../../../render/cluster/ClusterRenderer';
import { STEP_COLOURS } from '../../../render/cluster/palette';
import { specName } from '../../../spec';
import { Field } from '../../controls/Field';
import { Segmented } from '../../controls/Segmented';
import { Slider } from '../../controls/Slider';
import { Toggle } from '../../controls/Toggle';
import { useEngine } from '../../engine';
import { count } from '../../format';
import { MAX_STEPS, type ClusterOptions } from '../../options/cluster';
import { Hints, Notice, Panel, Progress, Status } from '../Chrome';
import { coxeterSymbol } from '../coxeterSymbol';
import { SubgroupList } from '../SubgroupList';
import type { ViewProps } from '../types';
import { useRenderer } from '../useRenderer';
import styles from '../views.module.css';
import { generatorNames, rootNames } from '../words';
import { ABOUT } from './about';
import own from './cluster.module.css';
import { SeedCard } from './SeedCard';
import { isCyclic, variableName } from './variables';

const MAX_CONES = 12000;

const RAMP = {
  width: 110,
  height: 8,
  borderRadius: 4,
  background: `linear-gradient(90deg, ${STEP_COLOURS.join(', ')})`,
};

/** The g-vector fan of the cluster algebra on the Cartan matrix of a rank-3 slice. */
export default function ClusterView({
  spec,
  info,
  options: o,
  dispatch,
}: ViewProps<ClusterOptions>) {
  const set = (patch: Partial<ClusterOptions>) => dispatch({ type: 'cluster', patch });
  const [hover, setHover] = useState<FanHover | null>(null);
  const [spin, setSpin] = useState(true);
  const [host, renderer] = useRenderer(
    (el) => new ClusterRenderer(el, setHover, (seed) => set({ seed })),
  );
  const groups = useEngine('info', 'subgroups', info ? [spec, 3] : null);
  const list = groups.args && specName(groups.args[0]) === specName(spec) ? groups.data : null;
  const index = list ? Math.min(o.group, list.length - 1) : 0;
  const group = list?.[index] ?? null;
  const orientation = group && isCyclic(group.cartan, o.orientation) ? 0 : o.orientation & 7;
  const query = useEngine(
    'scene',
    'clusterFan',
    group ? [spec, group.roots, { orientation, maxCones: MAX_CONES }] : null,
  );
  const fan = query.data;
  // The seed belongs to the fan asked for: until that arrives the one shown keeps its first.
  const seed = fan && query.current && o.seed < fan.count ? o.seed : 0;

  const slice = useRef('');
  useEffect(() => {
    if (!renderer || !fan || !query.args) return;
    const key = JSON.stringify(query.args.slice(0, 2));
    renderer.show(fan, slice.current === key);
    slice.current = key;
    // The arguments belong to the data: they change together.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [renderer, fan]);
  useEffect(() => renderer?.setSeed(seed), [renderer, fan, seed]);
  useEffect(() => renderer?.setOutside(o.from === 'outside'), [renderer, o.from]);
  const steps = Math.min(o.steps, MAX_STEPS);
  useEffect(() => renderer?.setSteps(steps < MAX_STEPS ? steps : null), [renderer, fan, steps]);
  useEffect(() => renderer?.setBoundary(o.tits), [renderer, fan, o.tits]);
  useEffect(() => renderer?.setGrowing(o.grow), [renderer, fan, o.grow]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);

  const shown = useMemo(() => (fan ? summary(fan) : null), [fan]);
  const empty = list?.length === 0;
  const error = groups.error ?? query.error;
  return (
    <>
      <div
        ref={host}
        className={styles.host}
        role="img"
        aria-label="The fan of the cluster algebra on a sphere"
        style={{ visibility: empty ? 'hidden' : 'visible' }}
      />
      <Progress active={groups.loading || query.loading} fraction={null} />
      {info && list && group && !empty && (
        <Panel title="Cluster fans" about={ABOUT}>
          <SubgroupList
            groups={list}
            info={info}
            selected={index}
            onSelect={(g) => set({ group: g, orientation: 0, seed: 0 })}
          />
          <Field label="Arrows">
            <div className={own.arrows} role="group" aria-label="Arrows">
              {PAIRS.map(([i, j], bit) => {
                if (group.cartan[i][j] === 0) return null;
                const flipped = orientation ^ (1 << bit);
                const cycle = isCyclic(group.cartan, flipped);
                const names = rootNames(group, info);
                const [from, to] = (orientation >> bit) & 1 ? [j, i] : [i, j];
                return (
                  <button
                    key={bit}
                    type="button"
                    disabled={cycle}
                    title={
                      cycle
                        ? 'Reversing this arrow would close a cycle, which belongs to no Coxeter element'
                        : 'Reverse this arrow: another Coxeter element, and another fan'
                    }
                    onClick={() => set({ orientation: flipped, seed: 0 })}
                  >
                    {names[from]} → {names[to]}
                  </button>
                );
              })}
            </div>
          </Field>
          <Field label="Seen from">
            <Segmented
              label="Seen from"
              options={[
                {
                  value: 'inside',
                  label: 'Inside',
                  title: 'From the pole of the sphere: the stereographic projection',
                },
                { value: 'outside', label: 'Outside', title: 'The sphere from outside' },
              ]}
              value={o.from}
              onChange={(from) => set({ from })}
            />
          </Field>
          <Field label="Mutations" value={steps < MAX_STEPS ? steps : 'all'}>
            <Slider
              label="Mutations"
              title="Draw the clusters within this many mutations of the first"
              value={steps}
              min={0}
              max={MAX_STEPS}
              onChange={(n) => set({ steps: n })}
            />
          </Field>
          <Toggle
            label="Tits cone"
            checked={o.tits && fan?.boundary !== null}
            disabled={fan?.boundary === null}
            title={
              fan?.boundary === null
                ? 'The chambers of a finite Weyl group fill the whole space'
                : 'The boundary of the Tits cone, the union of all chambers, and of its negative'
            }
            onChange={(tits) => set({ tits })}
          />
          <Toggle
            label="Grow"
            title="Draw the fan one mutation after another from its first cluster; switch on again to replay"
            checked={o.grow}
            onChange={(grow) => set({ grow })}
          />
          {o.from === 'outside' && (
            <Toggle
              label="Rotate"
              title="Turn the sphere slowly"
              checked={spin}
              onChange={setSpin}
            />
          )}
        </Panel>
      )}
      {info && group && fan && shown && !empty && (
        <Status>
          <div className={styles.legend}>
            <span>
              0
              <i style={RAMP} />
              10 mutations from the first cluster, then the colours repeat
            </span>
          </div>
          <span>
            {coxeterSymbol(group.cartan)} · {shown.text}
          </span>
          <span>
            Coxeter element c = {fan.coxeter.map((i) => generatorNames(group, info)[i]).join('')}
          </span>
        </Status>
      )}
      {info && group && fan && query.current && !empty && (
        <SeedCard
          fan={fan}
          seed={seed}
          info={info}
          group={group}
          onMutate={(to) => set({ seed: to })}
          onPoint={(cone) => renderer?.highlight(cone)}
        />
      )}
      {!empty && (
        <Hints>
          Click a triangle to go there · Drag to turn · Scroll to zoom · Double-click to reset
        </Hints>
      )}
      {hover && fan && query.current && info && group && hover.cone < fan.count && (
        <div
          className={styles.tooltip}
          style={
            hover.x > hover.width - 620
              ? { right: hover.width - hover.x + 14, top: hover.y + 14 }
              : { left: hover.x + 14, top: hover.y + 14 }
          }
        >
          {[0, 1, 2].map((k) => (
            <b key={k}>{variableName(fan, hover.cone, k, info, group)}</b>
          ))}
          <span>
            {fan.steps[hover.cone] === 0
              ? 'the first cluster'
              : `${count(fan.steps[hover.cone])} mutation${fan.steps[hover.cone] === 1 ? '' : 's'} from the first`}
          </span>
        </div>
      )}
      {list && empty && (
        <Notice>
          The roots of {info?.name} span fewer than three dimensions: there is no fan on a sphere.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </>
  );
}

/** The pairs of nodes, in the order of the bits of an orientation. */
const PAIRS = [
  [0, 1],
  [0, 2],
  [1, 2],
] as const;

/** What can be said of the whole fan. */
function summary(fan: ClusterFan): { text: string } {
  if (fan.complete) {
    const variables = new Set<string>();
    for (let v = 0; v < 3 * fan.count; v++)
      variables.add(fan.gVectors.subarray(3 * v, 3 * v + 3).join());
    return { text: `finite type: ${fan.count} clusters of ${variables.size} variables` };
  }
  const drawn = `the ${count(fan.count)} largest of infinitely many clusters`;
  return { text: `${fan.boundary === 0 ? 'affine' : 'indefinite'} type: ${drawn}` };
}
