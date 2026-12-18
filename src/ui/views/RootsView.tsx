import { useEffect, useRef, useState } from 'react';
import type { RootQuery } from '../../engine/api';
import { RootsRenderer, type Hover } from '../../render/roots/RootsRenderer';
import { specName } from '../../spec';
import { useEngine } from '../engine';
import { count, normLabel, rootString } from '../format';
import { validRoots, type RootsOptions } from '../state';
import { Hints, Notice, Progress, Status } from './Chrome';
import { DepthLegend, OrbitLegend } from './Legend';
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
  };
  const scene = useEngine('scene', 'rootScene', info ? [spec, query] : null);

  // Refit the camera when the picture changes nature, not when it only grows or is restyled.
  const shown = useRef('');
  const colour = useRef(o.colour);
  useEffect(() => {
    colour.current = o.colour;
  });
  const frame =
    scene.args && `${specName(scene.args[0])}/${scene.args[1].layout}/${scene.args[1].plane}`;
  useEffect(() => {
    if (!renderer || !scene.data || !frame) return;
    renderer.show(scene.data, colour.current, frame !== shown.current);
    shown.current = frame;
  }, [renderer, scene.data, frame]);
  useEffect(() => renderer?.recolour(o.colour), [renderer, o.colour]);
  useEffect(() => renderer?.setSpin(spin), [renderer, spin, scene.data]);

  const data = scene.data;
  const planar = data?.dims !== 3;
  return (
    <>
      <div ref={host} className={styles.host} />
      <Progress active={scene.loading} fraction={scene.progress} />
      {info && (
        <RootsPanel
          info={info}
          options={o}
          scene={data}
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
            {count(data.count)} roots · {count(data.edges.length / 2)} edges
            {scene.elapsed !== null && ` · ${Math.round(scene.elapsed)} ms`}
          </span>
        </Status>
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
        </div>
      )}
      {scene.error && <Notice tone="error">{scene.error}</Notice>}
    </>
  );
}
