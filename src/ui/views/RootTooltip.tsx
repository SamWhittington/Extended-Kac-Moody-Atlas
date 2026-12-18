import type { AlgebraInfo, ChamberGraph, Subgroup } from '../../engine/api';
import type { Hover } from '../../render/roots/RootsRenderer';
import { rootString } from '../format';
import styles from './views.module.css';
import { generatorNames, rootNames, wordOf } from './words';

/** A root of the reflection graph and the shortest w with root = w⁻¹β. */
export function RootTooltip({
  hover,
  graph,
  base,
  info,
  group,
}: {
  hover: Hover;
  graph: ChamberGraph;
  /** The generator whose orbit the graph is. */
  base: number;
  info: AlgebraInfo;
  group: Subgroup;
}) {
  const v = hover.index;
  const root = rootString(graph.coords.subarray(v * graph.size, (v + 1) * graph.size), info.labels);
  const beta = rootNames(group, info)[base];
  const word = wordOf(graph, v).map((i) => generatorNames(group, info)[i]);
  const flip = hover.x > hover.width - 620;
  return (
    <div
      className={styles.tooltip}
      style={
        flip
          ? { right: hover.width - hover.x + 14, top: hover.y + 14 }
          : { left: hover.x + 14, top: hover.y + 14 }
      }
    >
      <b>{root}</b>
      <span>
        {word.length
          ? `= w⁻¹${beta},  w = ${word.join(' ')}  (length ${word.length})`
          : `the generator ${beta}`}
      </span>
    </div>
  );
}
