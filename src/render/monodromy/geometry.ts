import {
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBuffer,
  InterleavedBufferAttribute,
} from 'three';
import type { Monodromy } from '../../engine/api';

/** Numbers to a point in the data: four coordinates, four of the normal, and |f|. */
export const STRIDE = 9;
/** Numbers to a piece of a tube: four points, two normals, its tone and its place on the curve. */
const PIECE = 26;

/**
 * The page: an instance of its tile, with every `step`-th row and column, for each sheet; and each
 * of them so many times over, once for every lamp.
 */
export function pageGeometry(data: Monodromy, step: number, times = 1): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  const buffer = new InterleavedBuffer(data.tile, STRIDE);
  g.setAttribute('point', new InterleavedBufferAttribute(buffer, 4, 0));
  g.setAttribute('across', new InterleavedBufferAttribute(buffer, 4, 4));
  g.setAttribute('size', new InterleavedBufferAttribute(buffer, 1, 8));
  g.setAttribute('sheet', new InstancedBufferAttribute(data.sheets, 3, false, times));
  const [rows, columns] = data.grid;
  const index: number[] = [];
  for (let i = 0; i + 1 < rows; i += step)
    for (let j = 0; j + 1 < columns; j += step) {
      const [p, q] = [i, Math.min(i + step, rows - 1)].map((row) => row * columns);
      const next = Math.min(j + step, columns - 1);
      index.push(p + j, p + next, q + j, p + next, q + next, q + j);
    }
  g.setIndex(index);
  g.instanceCount = (data.sheets.length / 3) * times;
  return g;
}

interface Strand {
  curve: Float32Array;
  /** 0 for gold, 1 for a loop that glows, 2 for a quiet one. */
  tone: number;
}

/**
 * The closed curves, with every `step`-th point, as tubes: a ring of squares, an instance of it for
 * every piece of a curve.
 */
export function tubeGeometry(strands: Strand[], step: number, sides: number, times = 1) {
  const g = piecesOf(strands, step, times);
  const ring = Array.from({ length: sides }, (_, k) => (2 * Math.PI * k) / sides);
  const corners = ring.flatMap((a) => [0, 1].flatMap((end) => [Math.cos(a), Math.sin(a), end]));
  g.setAttribute('position', new Float32BufferAttribute(corners, 3));
  g.setIndex(
    ring.flatMap((_, k) => {
      const [p, q] = [2 * k, 2 * ((k + 1) % sides)];
      return [p, q, p + 1, q, q + 1, p + 1];
    }),
  );
  return g;
}

function piecesOf(strands: Strand[], step: number, times: number): InstancedBufferGeometry {
  const pieces = strands.flatMap(({ curve, tone }) => {
    const n = Math.floor(curve.length / STRIDE / step);
    const at = (k: number, size: number) => {
      const from = ((k + n) % n) * step * STRIDE;
      return curve.subarray(from, from + size);
    };
    return Array.from({ length: n }, (_, k) =>
      [at(k - 1, 4), at(k, 8), at(k + 1, 8), at(k + 2, 4), [tone, k / n]].flatMap((x) => [...x]),
    ).flat();
  });
  const g = new InstancedBufferGeometry();
  const buffer = new InstancedInterleavedBuffer(Float32Array.from(pieces), PIECE, times);
  ['before', 'from', 'normalFrom', 'to', 'normalTo', 'after'].forEach((name, k) =>
    g.setAttribute(name, new InterleavedBufferAttribute(buffer, 4, 4 * k)),
  );
  g.setAttribute('tone', new InterleavedBufferAttribute(buffer, 2, PIECE - 2));
  g.instanceCount = (pieces.length / PIECE) * times;
  return g;
}
