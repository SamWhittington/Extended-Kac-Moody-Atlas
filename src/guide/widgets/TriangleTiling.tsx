import { useMemo, useState } from 'react';
import { Toggle } from '../../ui/controls/Toggle';
import { Canvas, Controls, Range, Readout } from '../kit';
import { kaleidoscope, tiles } from '../maths/kaleidoscope';
import { fillTile, frameOf, inFrame } from '../maths/paint';

const SIZE = 520;
/** Beyond this a slider stands for ∞: the two mirrors only meet at infinity. */
const MOST = 9;
const SPACES = {
  spherical: 'more than 1: the triangle lives on a sphere, and finitely many cover it',
  euclidean: 'exactly 1: the triangle lives on the flat plane',
  hyperbolic: 'less than 1: the triangle lives on the hyperbolic plane',
};

/** Three mirrors with angles π/p, π/q, π/r, and all the images of the triangle between them. */
export default function TriangleTiling() {
  const [m, setM] = useState([2, 3, 7]);
  const [lengths, setLengths] = useState(false);
  const orders = m.map((x) => (x > MOST ? 0 : x)) as [number, number, number];
  const key = orders.join();
  const { k, all } = useMemo(() => {
    const k = kaleidoscope(key.split(',').map(Number) as [number, number, number]);
    return { k, all: tiles(k, 5000, (at) => inFrame(k.geometry, at)) };
  }, [key]);
  const paint = (g: CanvasRenderingContext2D) => {
    frameOf(g, k.geometry, SIZE);
    const longest = all.at(-1)!.length;
    for (const tile of all) {
      const odd = tile.length % 2;
      g.fillStyle = lengths
        ? `hsl(${218 - (205 * tile.length) / longest} 58% ${odd ? 42 : 55}%)`
        : odd
          ? '#14233b'
          : '#4b8ae0';
      if (tile.length === 0) g.fillStyle = '#f5c04a';
      fillTile(g, k, tile.matrix);
    }
  };
  const name = (x: number) => (x > MOST ? '∞' : x);
  const sum = m.reduce((s, x) => s + (x > MOST ? 0 : 1 / x), 0);
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label={`The triangles of the group (${m.map(name).join(', ')})`}
        paint={paint}
      />
      <Controls>
        {['First angle', 'Second angle', 'Third angle'].map((name, i) => (
          <Range
            key={name}
            label={name}
            shown={m[i] > MOST ? '0' : `180° / ${m[i]}`}
            value={m[i]}
            min={2}
            max={MOST + 1}
            title="An angle of the triangle; at the end of the slider its corner is at infinity"
            onChange={(x) => setM(m.map((y, j) => (j === i ? x : y)))}
          />
        ))}
        <Toggle
          label="Colour by length"
          title="Colour each triangle by the number of reflections that reach it"
          checked={lengths}
          onChange={setLengths}
        />
      </Controls>
      <Readout>
        The group ({m.map(name).join(', ')}): the angles make <b>{sum.toFixed(3)}</b> times 180°,{' '}
        {SPACES[k.geometry]}.
        {k.geometry === 'spherical' && (
          <>
            {' '}
            Here there are <b>{all.length}</b>.
          </>
        )}
      </Readout>
    </>
  );
}
