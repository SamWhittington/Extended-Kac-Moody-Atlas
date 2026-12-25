import {
  BufferAttribute,
  DataTexture,
  FloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  RGBAFormat,
} from 'three';
import type { LatticePacking, OrbitPacking } from '../../engine/api';

/** Squares whose corners the shaders place, by the number of the vertex. */
export function squares(count: number): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3));
  g.setIndex([0, 1, 2, 2, 1, 3]);
  g.instanceCount = count;
  return g;
}

/** The balls of an orbit: their vectors, and which kind of shell each is. */
export function orbitGeometry(data: OrbitPacking): InstancedBufferGeometry {
  const g = squares(data.count);
  const [ball, more] = [new Float32Array(4 * data.count), new Float32Array(2 * data.count)];
  const kinds = data.shells.map((s) => s.node);
  for (let i = 0; i < data.count; i++) {
    ball.set(data.balls.subarray(5 * i, 5 * i + 4), 4 * i);
    more[2 * i] = data.balls[5 * i + 4];
    more[2 * i + 1] = Math.max(0, kinds.indexOf(data.node[i]));
  }
  g.setAttribute('ball', new InstancedBufferAttribute(ball, 4));
  g.setAttribute('more', new InstancedBufferAttribute(more, 2));
  return g;
}

/** The balls of a lattice: their centres in the slice and across it, and their shells. */
export function latticeGeometry(data: LatticePacking): InstancedBufferGeometry {
  const g = squares(data.count);
  g.setAttribute('centre', new InstancedBufferAttribute(data.centres, 3));
  g.setAttribute('offset', new InstancedBufferAttribute(data.offsets, 2));
  g.setAttribute('shell', new InstancedBufferAttribute(Float32Array.from(data.shell), 1));
  return g;
}

/** The inverse of the word of each ball in 7 texels, the node of its weight and its kind of shell. */
export function inverseTexture(data: OrbitPacking): DataTexture {
  const across = 292;
  const height = Math.max(1, Math.ceil(data.count / across));
  const texels = new Float32Array(4 * 7 * across * height);
  const kinds = data.shells.map((s) => s.node);
  for (let i = 0; i < data.count; i++) {
    const at = 28 * i;
    texels.set(data.inverse.subarray(25 * i, 25 * i + 25), at);
    texels[at + 25] = data.node[i];
    texels[at + 26] = Math.max(0, kinds.indexOf(data.node[i]));
  }
  const t = new DataTexture(texels, 7 * across, height, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
}
