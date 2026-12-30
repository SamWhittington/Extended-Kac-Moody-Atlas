import { useMemo, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { apply, type Vec } from '../../math/forms';
import { Canvas, Controls, Readout, type Point } from '../kit';
import {
  dot,
  fold,
  kaleidoscope,
  lift,
  project,
  tiles,
  type Kaleidoscope as Mirrors,
  type Tile,
} from '../maths/kaleidoscope';
import { fillTile, frameOf, inFrame, outline, strokeLine } from '../maths/paint';

const SIZE = 520;
const GROUPS: Record<string, [number, number, number]> = {
  '2 3 6': [2, 3, 6],
  '2 4 4': [2, 4, 4],
  '2 3 5': [2, 3, 5],
  '2 3 7': [2, 3, 7],
  '2 4 5': [2, 4, 5],
};
const COLOURS = ['#7db6ff', '#ff8a6e', '#5fe3b4'];
/** The polygons about each corner of the triangle. */
const FACES = ['#1d3a63', '#5c2c2b', '#1b4a40'];

/** One point in a triangle of mirrors, joined to its mirror images: a tiling by polygons. */
export default function WythoffSeed() {
  const [name, setName] = useState('2 3 6');
  const [seed, setSeed] = useState<Vec>([1, 0, 0]);
  const { k, all } = useMemo(() => {
    const k = kaleidoscope(GROUPS[name]);
    return { k, all: tiles(k, 2200, (at) => inFrame(k.geometry, at)) };
  }, [name]);
  const values = k.covectors.map((c) => dot(c, seed));
  // On a mirror the point is its own image there, and has no edge across it.
  const off = values.map((v) => v > 1e-6);
  const even =
    Math.max(...values.filter((_, i) => off[i])) - Math.min(...values.filter((_, i) => off[i])) <
    1e-6;

  const paint = (g: CanvasRenderingContext2D) => draw(g, k, all, seed);
  const move = ([x, y]: Point) => {
    const p = lift(k.geometry, [(x - SIZE / 2) / (SIZE / 2.04), (SIZE / 2 - y) / (SIZE / 2.04)]);
    // A press anywhere stands for the point of the first triangle that it mirrors.
    if (p) setSeed(settle(k, fold(k, p).at));
  };
  const ringed = off.filter(Boolean).length;
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label="A tiling made from one point"
        paint={paint}
        onPoint={move}
      />
      <Controls>
        <Segmented
          label="Mirrors"
          value={name}
          onChange={(n) => {
            setName(n);
            setSeed([1, 0, 0]);
          }}
          options={Object.keys(GROUPS).map((n) => ({
            value: n,
            label: `(${n.replaceAll(' ', ', ')})`,
            title: `Mirrors at the angles π/${n.replaceAll(' ', ', π/')}`,
          }))}
        />
      </Controls>
      <Readout>
        The point is off <b>{ringed}</b> of the 3 mirrors, and so{' '}
        {ringed === 1 ? '1 node is' : `${ringed} nodes are`} ringed.{' '}
        {ringed === 1 ? (
          'There is one kind of edge, and all edges are equally long.'
        ) : even ? (
          <>
            It is equally far from these mirrors, so all edges are equally long: a <b>uniform</b>{' '}
            tiling.
          </>
        ) : (
          'Its distances from them differ, and so do the lengths of the edges.'
        )}
      </Readout>
    </>
  );
}

/** The tiles, the edges in the colours of the mirrors that halve them, and the point itself. */
function draw(g: CanvasRenderingContext2D, k: Mirrors, all: Tile[], seed: Vec) {
  const { geometry, vectors, covectors } = k;
  frameOf(g, geometry, SIZE);
  // The part of each polygon in a tile: from its corner to where the edges cross the two walls there.
  const feet = covectors.map((c, i) => seed.map((x, a) => x - dot(c, seed) * vectors[i][a]));
  k.corners.forEach((corner, i) => {
    const part = [corner, feet[(i + 1) % 3], seed, feet[(i + 2) % 3]];
    g.fillStyle = FACES[i];
    for (const { matrix } of all) {
      g.beginPath();
      outline(
        g,
        geometry,
        part.map((x) => apply(matrix, x)),
      );
      g.fill();
    }
  });
  g.fillStyle = 'rgba(7, 9, 13, 0.22)';
  for (const t of all) if (t.length % 2) fillTile(g, k, t.matrix);
  g.fillStyle = 'rgba(245, 192, 74, 0.3)';
  fillTile(g, k, all[0].matrix);
  g.strokeStyle = '#f5c04a';
  g.lineWidth = 0.007;
  g.stroke();
  g.lineCap = 'round';
  covectors.forEach((c, i) => {
    const twice = 2 * dot(c, seed);
    if (twice < 1e-6) return;
    const image = seed.map((x, a) => x - twice * vectors[i][a]);
    g.strokeStyle = COLOURS[i];
    // Every edge joins two tiles; the even ones draw it.
    for (const { matrix, length } of all) {
      if (length % 2) continue;
      g.lineWidth =
        geometry === 'hyperbolic'
          ? 0.016 *
              (1 -
                Math.min(0.97, Math.hypot(matrix[1][0], matrix[2][0]) / (1 + matrix[0][0])) ** 2) +
            0.001
          : 0.012;
      strokeLine(g, geometry, apply(matrix, seed), apply(matrix, image));
    }
  });
  g.fillStyle = '#fff';
  g.beginPath();
  const [x, y] = project(geometry, seed);
  g.arc(x, y, 0.024, 0, 7);
  g.fill();
}

/** Near a corner, the middle of a side or the centre of the chamber the point settles there. */
function settle(k: Mirrors, x: Vec): Vec {
  const values = k.covectors.map((c) => dot(c, x));
  const largest = Math.max(...values);
  const kept = values.map((v) => (v < 0.22 * largest ? 0 : v));
  const on = kept.filter((v) => v > 0);
  const even = Math.max(...on) < 1.35 * Math.min(...on);
  return withValues(k, even ? kept.map((v) => (v ? 1 : 0)) : kept);
}

/** The point of the model with these values on the mirrors, up to a factor. */
function withValues({ covectors: [a, b, c], geometry }: Mirrors, v: number[]): Vec {
  const cross = (p: Vec, q: Vec) => [
    p[1] * q[2] - p[2] * q[1],
    p[2] * q[0] - p[0] * q[2],
    p[0] * q[1] - p[1] * q[0],
  ];
  const parts = [cross(b, c), cross(c, a), cross(a, b)];
  const sign = Math.sign(dot(a, parts[0]));
  const x = [0, 1, 2].map((i) => sign * parts.reduce((s, part, j) => s + v[j] * part[i], 0));
  const size =
    geometry === 'euclidean'
      ? x[0]
      : Math.sqrt(
          Math.abs(x[0] ** 2 + (geometry === 'spherical' ? 1 : -1) * (x[1] ** 2 + x[2] ** 2)),
        );
  return x.map((t) => t / size);
}
