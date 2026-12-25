import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  SphereGeometry,
} from 'three';
import type { Knots } from '../../engine/api';
import { flowPoint } from '../../math/flow';
import type { Tones } from './palette';
import { SIDES } from './shaders';
import { curveOf, pairOf, taperOf, type Strands } from './strands';

/** The size of a bead in radii of a strand, and of how much of the way to the next it may take. */
const BEAD = 2.7;
const SHARE = 0.42;
/** Squares of a sheet of glass, round it and along it. */
const SHEET = 120;

/** The triangles between the rings of vertices round the points of each strand. */
export function strandGeometry({ starts }: Strands): BufferGeometry {
  const index = new Uint32Array(6 * SIDES * (starts[starts.length - 1] - (starts.length - 1)));
  let at = 0;
  for (let c = 0; c + 1 < starts.length; c++)
    for (let i = starts[c]; i + 1 < starts[c + 1]; i++)
      for (let k = 0; k < SIDES; k++) {
        const [a, b] = [i * SIDES + k, i * SIDES + ((k + 1) % SIDES)];
        index.set([a, b, a + SIDES, b, b + SIDES, a + SIDES], at);
        at += 6;
      }
  const g = new BufferGeometry();
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

/** The beads, instances of a ball: `at` on the 3-sphere, `more` as the shaders read it. */
export function beadGeometry(data: Knots, tones: Tones, radius: number): InstancedBufferGeometry {
  const pair = pairOf(data);
  const count = data.beadTime.length;
  const [at, more] = [new Float32Array(4 * count), new Float32Array(4 * count)];
  const tapers = Array.from(data.closed, (_, c) => taperOf(data, c));
  for (let i = 0; i < count; i++)
    at.set(flowPoint(pair, curveOf(data, data.beadCurve[i]), data.beadTime[i]), 4 * i);
  for (let i = 0; i < count; i++) {
    const [c, t] = [data.beadCurve[i], data.beadTime[i]];
    // Beads that crowd together are small enough to be told apart.
    let near = Infinity;
    for (let j = 0; j < count; j++) {
      if (j === i) continue;
      let square = 0;
      for (let k = 0; k < 4; k++) square += (at[4 * i + k] - at[4 * j + k]) ** 2;
      near = Math.min(near, square);
    }
    const size = Math.min(BEAD * tapers[c](t), (SHARE * Math.sqrt(near)) / radius);
    more.set([t, size, tones.beads[i], c], 4 * i);
  }
  const g = new InstancedBufferGeometry();
  const ball = new SphereGeometry(1, 28, 20);
  g.setAttribute('position', ball.getAttribute('position'));
  g.setIndex(ball.index);
  g.setAttribute('at', new InstancedBufferAttribute(at, 4));
  g.setAttribute('more', new InstancedBufferAttribute(more, 4));
  g.instanceCount = count;
  return g;
}

/** The same instances, each a square with its corners at ±1. */
export function lightGeometry(beads: InstancedBufferGeometry): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const corners = [-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0];
  g.setAttribute('position', new BufferAttribute(Float32Array.from(corners), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  for (const name of ['at', 'more']) g.setAttribute(name, beads.getAttribute(name));
  g.instanceCount = beads.instanceCount;
  return g;
}

/** A sheet for each torus, instances of a square: the seed of one of its curves. */
export function glassGeometry(data: Knots, tones: Tones): InstancedBufferGeometry {
  const chosen = Array.from(data.torus, (_, c) => c).filter((c) => {
    const p = curveOf(data, c);
    // A circle sweeps out no surface.
    const thin = Math.hypot(p[0], p[1]) < 1e-6 || Math.hypot(p[2], p[3]) < 1e-6;
    const shift = data.pair[1] >= 0 && data.parts[data.pair[1]].kind === 'shift';
    return !thin && !(shift && data.closed[c]) && data.torus.indexOf(data.torus[c]) === c;
  });
  const g = new InstancedBufferGeometry();
  const [position, index]: [number[], number[]] = [[], []];
  for (let i = 0; i <= SHEET; i++)
    for (let j = 0; j <= SHEET; j++) {
      position.push(i / SHEET, j / SHEET, 0);
      const a = i * (SHEET + 1) + j;
      if (i < SHEET && j < SHEET)
        index.push(a, a + 1, a + SHEET + 1, a + 1, a + SHEET + 2, a + SHEET + 1);
    }
  g.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3));
  g.setIndex(index);
  const seeds = chosen.flatMap((c) => Array.from(curveOf(data, c)));
  const more = chosen.flatMap((c) => [
    data.spans[2 * c],
    data.spans[2 * c + 1],
    tones.curves[c],
    c,
  ]);
  g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from(seeds), 4));
  g.setAttribute('more', new InstancedBufferAttribute(Float32Array.from(more), 4));
  g.instanceCount = chosen.length;
  return g;
}
