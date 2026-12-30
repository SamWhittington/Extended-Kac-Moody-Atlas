import { useMemo, useState } from 'react';
import {
  BLUE,
  Canvas,
  Controls,
  CORAL,
  GOLD,
  GREEN,
  LINE,
  Range,
  Readout,
  Split,
  Svg,
} from '../kit';

/** A weight of sl₃ in the plane, as a point of the triangle lattice, with its multiplicity. */
interface Weight {
  x: number;
  y: number;
  multiplicity: number;
}

/** The fundamental weights, of length √(2/3). */
const [W1, W2] = [
  [1 / Math.sqrt(2), 1 / Math.sqrt(6)],
  [0, Math.sqrt(2 / 3)],
];

/** The weights of the representation (p, q): by its tableaux, that is Gelfand–Tsetlin patterns. */
function weights(p: number, q: number): Weight[] {
  const found = new Map<string, Weight>();
  const [a, b, c] = [p + q, q, 0];
  for (let d = b; d <= a; d++)
    for (let e = c; e <= b; e++)
      for (let f = e; f <= d; f++) {
        // How often the letters 1, 2 and 3 stand in the tableau.
        const [n1, n2, n3] = [f, d + e - f, a + b + c - d - e];
        const [m1, m2] = [n1 - n2, n2 - n3];
        const known = found.get(`${m1},${m2}`);
        if (known) known.multiplicity++;
        else
          found.set(`${m1},${m2}`, {
            x: m1 * W1[0] + m2 * W2[0],
            y: m1 * W1[1] + m2 * W2[1],
            multiplicity: 1,
          });
      }
  return [...found.values()];
}

const COLOURS = [BLUE, GREEN, GOLD, CORAL, '#b78bff'];
const SIZE = 300;

/** The weights of a representation of sl₃, and its character as a picture. */
export default function WeightHexagon() {
  const [p, setP] = useState(1);
  const [q, setQ] = useState(1);
  const all = useMemo(() => weights(p, q), [p, q]);
  const dimension = ((p + 1) * (q + 1) * (p + q + 2)) / 2;
  const paint = (g: CanvasRenderingContext2D) => {
    const n = 150;
    const image = g.createImageData(n, n);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const [x, y] = [(i / n - 0.5) * 17, (0.5 - j / n) * 17];
        let value = 0;
        for (const w of all) value += w.multiplicity * Math.cos(w.x * x + w.y * y);
        const t = value / dimension;
        const k = 4 * (j * n + i);
        const light = Math.abs(t) ** 0.6;
        const [r, h, b] = t > 0 ? [245, 192, 74] : [90, 162, 255];
        image.data.set([7 + (r - 7) * light, 9 + (h - 9) * light, 13 + (b - 13) * light, 255], k);
      }
    const small = new OffscreenCanvas(n, n);
    small.getContext('2d')!.putImageData(image, 0, 0);
    g.drawImage(small, 0, 0, SIZE, SIZE);
  };
  const scale = 128 / Math.max(1.3, ...all.map((w) => Math.hypot(w.x, w.y)));
  return (
    <>
      <Split>
        <Svg width={SIZE} height={SIZE} label="The weights">
          {[0, 60, 120].map((a) => (
            <path key={a} d="M150 8V292" stroke={LINE} transform={`rotate(${a} 150 150)`} />
          ))}
          {all.map(({ x, y, multiplicity }) =>
            Array.from({ length: multiplicity }, (_, k) => (
              <circle
                key={`${x},${y},${k}`}
                cx={150 + scale * x}
                cy={150 - scale * y}
                r={5 + 4.5 * k}
                fill={k ? 'none' : COLOURS[Math.min(multiplicity, 5) - 1]}
                stroke={COLOURS[Math.min(multiplicity, 5) - 1]}
                strokeWidth={1.6}
              />
            )),
          )}
        </Svg>
        <Canvas width={SIZE} height={SIZE} label="The character" paint={paint} />
      </Split>
      <Controls>
        <Range
          label="p"
          value={p}
          min={0}
          max={5}
          title="How often the first fundamental weight is taken"
          onChange={setP}
        />
        <Range
          label="q"
          value={q}
          min={0}
          max={5}
          title="How often the second one is taken"
          onChange={setQ}
        />
      </Controls>
      <Readout>
        Dimension (p + 1)(q + 1)(p + q + 2)/2 = <b>{dimension}</b>, the sum of the multiplicities:{' '}
        {all.length} weights, the most frequent <b>{Math.max(...all.map((w) => w.multiplicity))}</b>{' '}
        times.{' '}
        {p === 1 &&
          q === 1 &&
          'These are the six roots of A₂ and twice 0: the algebra acting on itself.'}
        {p + q === 1 && 'The representation by 3 × 3 matrices, whose dimension is 3.'}
      </Readout>
    </>
  );
}
