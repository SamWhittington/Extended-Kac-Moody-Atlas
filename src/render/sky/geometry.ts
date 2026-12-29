import {
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
} from 'three';
import type { LatticeSky } from '../../engine/api';

/** Segments of a line that joins two stars. */
const SEGMENTS = 64;

/** The stars as points. */
export function starPoints({ stars }: LatticeSky): BufferGeometry {
  const g = new BufferGeometry();
  const star = new BufferAttribute(stars, 4);
  // three.js asks for positions, though the shader has none.
  return g.setAttribute('star', star).setAttribute('position', star);
}

/** The stars as squares from −1 to 1, which are not lost with their middle at the rim of the picture. */
export function starSquares({ stars }: LatticeSky): InstancedBufferGeometry {
  const g = strip([-1, 1]);
  g.setAttribute('star', new InstancedBufferAttribute(stars, 4));
  return g;
}

/** The pairs as strips along the lines that join them, x from 0 to 1. */
export function pairLines({ stars, pairs }: LatticeSky): InstancedBufferGeometry {
  const g = strip(Array.from({ length: SEGMENTS + 1 }, (_, s) => s / SEGMENTS));
  const count = pairs.length / 2;
  ['from', 'to'].forEach((name, end) => {
    const at = new Float32Array(4 * count);
    for (let i = 0; i < count; i++) {
      const star = 4 * pairs[2 * i + end];
      at.set(stars.subarray(star, star + 4), 4 * i);
    }
    g.setAttribute(name, new InstancedBufferAttribute(at, 4));
  });
  return g;
}

/** A strip through these places x, with y from −1 to 1. */
function strip(places: number[]): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const corners = places.flatMap((x) => [x, -1, 0, x, 1, 0]);
  g.setAttribute('position', new BufferAttribute(Float32Array.from(corners), 3));
  g.setIndex(places.slice(1).flatMap((_, s) => [0, 1, 2, 1, 3, 2].map((k) => 2 * s + k)));
  return g;
}

/** The number of stars with n0 up to a bound: the first ones of the list. */
export const starsUpTo = ({ stars, count }: LatticeSky, most: number): number =>
  firstOf(count, (i) => stars[4 * i] > most);

/** The number of pairs of such stars, which are sorted by the later star of the two. */
export const pairsUpTo = (sky: LatticeSky, most: number): number => {
  const stars = starsUpTo(sky, most);
  return firstOf(sky.pairs.length / 2, (i) => sky.pairs[2 * i + 1] >= stars);
};

/** The first of `count` indices from which on something is so. */
function firstOf(count: number, so: (i: number) => boolean): number {
  let [low, high] = [0, count];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (so(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}
