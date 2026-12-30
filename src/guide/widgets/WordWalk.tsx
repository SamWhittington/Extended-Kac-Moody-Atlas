import { useMemo, useState } from 'react';
import type { Geometry } from '../../engine/api';
import { Buttons } from '../../ui/controls/Buttons';
import { Chips } from '../../ui/controls/Chips';
import { Segmented } from '../../ui/controls/Segmented';
import { subscript } from '../../ui/format';
import { identity, mul, type Mat } from '../../math/forms';
import { Canvas, Controls, Goal, Readout, type Point } from '../kit';
import { fold, kaleidoscope, lift, project, tiles } from '../maths/kaleidoscope';
import { fillTile, frameOf, inFrame, strokeLine } from '../maths/paint';

const SIZE = 500;
const GROUPS: Record<string, [number, number, number]> = {
  'Affine A₂': [3, 3, 3],
  '(2, 4, 5)': [2, 4, 5],
  '(2, 3, ∞)': [2, 3, 0],
};
const COLOURS = ['#5aa2ff', '#ff6b4a', '#34d399'];
const spell = (word: number[]) =>
  word.map((i) => `s${subscript(i + 1)}`).join(' ') || 'the empty word';

const DOORS = ['blue', 'coral', 'green'];

/** How large the picture is near a tile, from 1 in the middle to 0 at the rim of the disk. */
function nearness(geometry: Geometry, matrix: Mat): number {
  const [x, y] = project(
    geometry,
    matrix.map((row) => row[0]),
  );
  return geometry === 'hyperbolic' ? 1 - 0.9 * (x * x + y * y) : 1;
}

/** Walk from triangle to triangle by letters, and compare the word with the shortest one. */
export default function WordWalk() {
  const [name, setName] = useState('Affine A₂');
  const [word, setWord] = useState<number[]>([]);
  const { k, all } = useMemo(() => {
    const k = kaleidoscope(GROUPS[name]);
    return { k, all: tiles(k, 2500, (at) => inFrame(k.geometry, at)) };
  }, [name]);
  // The walk goes through the tiles of the beginnings of the word.
  const stops = useMemo(() => {
    const out = [identity(3)];
    for (const i of word) out.push(mul(out.at(-1)!, k.mirrors[i]));
    return out;
  }, [word, k]);
  const shortest = useMemo(
    () =>
      fold(
        k,
        stops.at(-1)!.map((row) => row[0]),
      ).word,
    [k, stops],
  );

  const paint = (g: CanvasRenderingContext2D) => {
    frameOf(g, k.geometry, SIZE);
    for (const t of all) {
      g.fillStyle = t.length % 2 ? '#101926' : '#1a2740';
      fillTile(g, k, t.matrix);
    }
    // The sides of each tile in the colour of the letter that crosses them.
    for (const t of all) {
      if (t.length % 2) continue;
      k.corners.forEach((_, i) => {
        const [a, b] = [1, 2].map((j) =>
          t.matrix.map((row) => row.reduce((s, x, l) => s + x * k.corners[(i + j) % 3][l], 0)),
        );
        g.strokeStyle = COLOURS[i];
        g.globalAlpha = 0.8;
        g.lineWidth = 0.011 * nearness(k.geometry, t.matrix);
        strokeLine(g, k.geometry, a, b);
      });
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(245, 192, 74, 0.8)';
    fillTile(g, k, stops[0]);
    if (word.length) {
      g.fillStyle = 'rgba(255, 255, 255, 0.35)';
      fillTile(g, k, stops.at(-1)!);
    }
    g.strokeStyle = '#fff';
    g.lineWidth = 0.012;
    stops.slice(1).forEach((m, n) =>
      strokeLine(
        g,
        k.geometry,
        stops[n].map((r) => r[0]),
        m.map((r) => r[0]),
      ),
    );
    const [x, y] = project(
      k.geometry,
      stops.at(-1)!.map((r) => r[0]),
    );
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(x, y, 0.022, 0, 7);
    g.fill();
  };
  const visit = ([x, y]: Point, down: boolean) => {
    const p = lift(k.geometry, [(x - SIZE / 2) / (SIZE / 2.04), (SIZE / 2 - y) / (SIZE / 2.04)]);
    if (down && p) setWord(fold(k, p).word);
  };
  const home = word.length >= 6 && shortest.length === 0 && word.every((s, n) => s !== word[n + 1]);
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label="A walk through the triangles"
        paint={paint}
        onPoint={visit}
      />
      <Controls>
        <Chips
          label="Go through a door"
          chosen={[]}
          onChoose={(i) => setWord([...word, i])}
          options={DOORS.map((colour, i) => ({
            value: i,
            label: (
              <span style={{ color: COLOURS[i], padding: '0 8px', font: '500 14px var(--font)' }}>
                s{subscript(i + 1)} {colour}
              </span>
            ),
            title: `Go through the ${colour} door`,
          }))}
        />
        <Buttons
          actions={[
            {
              label: 'Undo',
              title: 'Take the last letter away',
              disabled: !word.length,
              onClick: () => setWord(word.slice(0, -1)),
            },
            { label: 'Home', title: 'Back to the golden triangle', onClick: () => setWord([]) },
          ]}
        />
        <Segmented
          label="Group"
          value={name}
          onChange={(n) => {
            setName(n);
            setWord([]);
          }}
          options={Object.keys(GROUPS).map((n) => ({
            value: n,
            label: n,
            title: `Three mirrors with the angles of ${n}`,
          }))}
        />
      </Controls>
      <Readout>
        Your word: <b>{spell(word)}</b>, {word.length} {word.length === 1 ? 'letter' : 'letters'}.{' '}
        {word.length === shortest.length ? (
          'It is reduced: no shorter one leads here.'
        ) : (
          <>
            It is not reduced: <b>{spell(shortest)}</b> leads to the same triangle.
          </>
        )}
      </Readout>
      <Goal done={home}>
        Go through at least six doors and come home, but never through the same door twice in a row.
      </Goal>
    </>
  );
}
