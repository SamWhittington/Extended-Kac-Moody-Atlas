import { useEffect, useMemo, useRef, useState } from 'react';
import type { AlgebraInfo, RootQuery, RootScene } from '../../engine/api';
import { RootsRenderer, type Hover } from '../../render/roots/RootsRenderer';
import { specName } from '../../spec';
import { useEngine } from '../engine';
import { alpha, count, normLabel, rootString } from '../format';
import { validRoots, type RootsOptions, orbitsChosen } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { DepthLegend, OrbitLegend } from './Legend';
import { BlockTreeCard } from './BlockTreeCard';
import { RootsPanel } from './RootsPanel';
import type { ViewProps } from './types';
import { useRenderer } from './useRenderer';
import styles from './views.module.css';

export default function RootsView({ spec, info, options, dispatch }: ViewProps<RootsOptions>) {
  const [hover, setHover] = useState<Hover | null>(null);
  const [spin, setSpin] = useState(true);
  const [host, renderer] = useRenderer((el) => new RootsRenderer(el, setHover));
  const o = info ? validRoots(options, info) : options;
  const query: RootQuery = {
    depth: o.depth,
    signed: o.signed,
    prune: o.prune,
    layout: o.layout,
    plane: o.plane,
    edges: o.edges,
    cells: o.cells && (o.layout === 'force' || o.layout === 'force2d'),
    orbits: orbitsChosen(o, spec),
    orbitDepth: o.orbitDepth,
  };
  const scene = useEngine('scene', 'rootScene', info ? [spec, query] : null);
  const graphLayout = o.layout === 'force' || o.layout === 'force2d';
  // The A1 towers: the tree of blocks of the graph (Prop. 4.4).
  const towerOfA1 = spec.family === 'A' && spec.rank === 1 && !spec.twist && !!spec.ext;
  const blocks = useEngine(
    'info',
    'blockTree',
    towerOfA1 && graphLayout && o.blocks ? [spec, { depth: o.depth, prune: o.prune }] : null,
  );
  // The A_r towers (r ≥ 2): the winding cycle, which no polygons fill (Prop. 4.3).
  const current = scene.current ? scene.data : null;
  const winding = useMemo(() => {
    const cycle = info?.winding;
    const data = current;
    if (!cycle || !data || !graphLayout) return null;
    const where = new Map(
      Array.from({ length: data.count }, (_, v) => [
        data.coords.subarray(v * data.size, (v + 1) * data.size).join(),
        v,
      ]),
    );
    const at = cycle.map((x) => where.get(x.join()));
    return at.every((v) => v !== undefined) ? (at as number[]) : null;
  }, [info, current, graphLayout]);

  // Refit the camera when the picture changes nature, not when it only grows or is restyled.
  const shown = useRef('');
  const frame =
    scene.args && `${specName(scene.args[0])}/${scene.args[1].layout}/${scene.args[1].plane}`;
  useEffect(() => {
    if (!renderer || !scene.data || !frame) return;
    renderer.show(scene.data, frame !== shown.current, o.grow);
    shown.current = frame;
  }, [renderer, scene.data, frame, o.grow]);
  useEffect(() => renderer?.setColouring(o.colour), [renderer, o.colour]);
  useEffect(() => renderer?.showPath(winding), [renderer, winding]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin]);

  const data = scene.data;
  const planar = data?.dims !== 3;
  return (
    <>
      <div ref={host} className={styles.host} />
      <Progress active={scene.loading} fraction={scene.progress} />
      {info && (
        <RootsPanel
          spec={spec}
          info={info}
          options={o}
          scene={scene.current ? data : null}
          spin={spin}
          onSpin={setSpin}
          onChange={(patch) => dispatch({ type: 'roots', patch })}
        />
      )}
      {data && info && (
        <Status>
          {o.colour === 'orbit' ? (
            <OrbitLegend info={info} />
          ) : (
            <DepthLegend max={data.depthReached} />
          )}
          <span>
            {count(data.count)} roots ·{' '}
            {data.rings.length
              ? `${count(data.rings.length)} orbit circles of w`
              : `${count(data.edges.length / 2)} edges`}
            {scene.elapsed !== null && ` · ${Math.round(scene.elapsed)} ms`}
          </span>
          {data.steps > 0 && (
            <span>
              The orbits under the Coxeter element w of{' '}
              {data.orbitDepth
                ? `the roots within reflection depth ${data.orbitDepth}`
                : 'the simple roots'}
              , {data.steps} roots of each
            </span>
          )}
          {winding && <span>Vermilion: the winding cycle (Prop. 4.3), which no polygons fill</span>}
        </Status>
      )}
      {blocks.current && blocks.data && spec.ext && (
        <BlockTreeCard
          tree={blocks.data}
          n={spec.ext}
          onClose={() => dispatch({ type: 'roots', patch: { blocks: false } })}
        />
      )}
      <Hints>
        {planar
          ? 'Drag to pan · Scroll to zoom'
          : 'Drag to rotate · Scroll to zoom · Right-drag to pan'}{' '}
        · Double-click to reset
      </Hints>
      {hover && data && info && (
        <div
          className={styles.tooltip}
          // Left of the pointer when the right of the canvas is near (or under the panel).
          style={
            hover.x > hover.width - 620
              ? { right: hover.width - hover.x + 14, top: hover.y + 14 }
              : { left: hover.x + 14, top: hover.y + 14 }
          }
        >
          <b>
            {rootString(
              data.coords.subarray(hover.index * data.size, (hover.index + 1) * data.size),
              info.labels,
            )}
          </b>
          <span>
            depth {data.depth[hover.index]} · (β, β) ={' '}
            {normLabel(info.norms[info.orbits.indexOf(data.orbit[hover.index])])}
          </span>
          {info.parity !== null && <span>{parityText(info, data, hover.index)}</span>}
        </div>
      )}
      {scene.error && <Notice tone="error">{scene.error}</Notice>}
    </>
  );
}

/**
 * For the towers over A_1, B_2 and C_r: the parity of the α_L^∨-coefficient of β^∨, which is
 * odd on the orbit of α_L and even on the other orbit of long roots (Sect. 4.1).
 */
function parityText(info: AlgebraInfo, data: RootScene, v: number): string {
  const L = info.parity!;
  const norm = info.norms[info.orbits.indexOf(data.orbit[v])];
  const long = Math.max(...info.norms);
  if (norm !== long) return 'a short root';
  const coefficient = (data.coords[v * data.size + L] * info.norms[L]) / norm;
  const name = alpha(info.labels[L]);
  return Math.abs(coefficient) % 2 === 1
    ? `${name}ᵛ-coefficient of βᵛ odd: the orbit of ${name}`
    : `${name}ᵛ-coefficient of βᵛ even: the other orbit of long roots`;
}
