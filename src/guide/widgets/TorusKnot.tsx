import { useState } from 'react';
import { calm, Canvas, Controls, gcd, Range, Readout, useFrames } from '../kit';

const SIZE = 480;
/** The radius of the tube of the torus; the way round its middle has the radius 1. */
const TUBE = 0.42;
const SCALE = SIZE / 3.1;
const HUES = [212, 12, 42, 158, 280, 190, 330];

/** A curve that runs p times round a torus one way and q times the other. */
export default function TorusKnot() {
  const [p, setP] = useState(2);
  const [q, setQ] = useState(3);
  const [turn, setTurn] = useState(0.4);
  useFrames((dt) => setTurn(turn + 0.35 * dt), !calm());
  const g0 = gcd(p, q);
  /** The point of the torus at the angles u round the hole and v through it, seen from above. */
  const place = (u: number, v: number) => {
    const r = 1 + TUBE * Math.cos(v);
    const [x, y, z] = [r * Math.cos(u + turn), TUBE * Math.sin(v), r * Math.sin(u + turn)];
    return [SCALE * x, SCALE * (0.75 * y + 0.66 * z), 0.75 * z - 0.66 * y];
  };
  const paint = (g: CanvasRenderingContext2D) => {
    const [a, b] = [p / g0, q / g0];
    const turns = (t: number) => 2 * Math.PI * t;
    /** Short pieces of all lines, drawn from the far ones to the near; those of the torus have no hue. */
    const pieces: { from: number[]; to: number[]; hue?: number; light?: number[][] }[] = [];
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 24; j++) {
        const from = place(turns(i / 24), turns(j / 24));
        pieces.push({ from, to: place(turns(i / 24), turns((j + 1) / 24)) });
        if (j % 3 === 0) pieces.push({ from, to: place(turns((i + 1) / 24), turns(j / 24)) });
      }
    const count = Math.round(120 * (a + b / 2));
    for (let strand = 0; strand < g0; strand++) {
      const point = (i: number) =>
        place(turns((a * i) / count), turns((b * i) / count + strand / p));
      for (let i = 0; i < count; i++)
        pieces.push({
          from: point(i),
          to: point(i + 1),
          hue: HUES[strand],
          // Longer than the piece, or the round end of the next one would cover it.
          light: [point(i - 2), point(i + 3)],
        });
    }
    pieces.sort((s, t) => t.from[2] - s.from[2]);
    g.translate(SIZE / 2, SIZE / 2);
    const line = (from: number[], to: number[], width: number, colour: string) => {
      g.lineWidth = width;
      g.strokeStyle = colour;
      g.beginPath();
      g.moveTo(from[0], from[1]);
      g.lineTo(to[0], to[1]);
      g.stroke();
    };
    for (const { from, to, hue, light } of pieces) {
      const near = (1.4 - from[2]) / 2.8;
      if (!light) {
        line(from, to, 0.8, `hsl(215 45% 60% / ${0.05 + 0.2 * near})`);
        continue;
      }
      // The dark sides end where the piece does, so that they do not cut into the one before it.
      g.lineCap = 'butt';
      line(from, to, 17, '#07090d');
      g.lineCap = 'round';
      line(from, to, 10, `hsl(${hue} 75% ${24 + 34 * near}%)`);
      line(light[0], light[1], 3, `hsl(${hue} 85% ${36 + 44 * near}%)`);
    }
  };
  const knotted = g0 === 1 && Math.min(p, q) > 1;
  const NAMES: Record<string, string> = {
    '2,3': 'the trefoil',
    '2,5': 'the cinquefoil',
    '3,4': 'the edge of the surface of E₆',
    '3,5': 'the edge of the surface of E₈',
  };
  const known = NAMES[[p, q].sort().join()];
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label={`The (${p}, ${q}) torus knot or link`}
        paint={paint}
      />
      <Controls>
        <Range
          label="Times round the hole: p"
          value={p}
          min={1}
          max={7}
          title="How often the curve goes the long way round"
          onChange={setP}
        />
        <Range
          label="Times through the hole: q"
          value={q}
          min={1}
          max={7}
          title="How often it goes the short way"
          onChange={setQ}
        />
      </Controls>
      <Readout>
        {g0 > 1 ? (
          <>
            p and q share the factor {g0}, so there are <b>{g0} curves</b>, each linked with every
            other {p === q ? 'once' : `${(p * q) / g0 ** 2} times`}.
          </>
        ) : knotted ? (
          <>
            One curve, <b>truly knotted</b>
            {known && `: ${known}`}. The simplest two-sided surface with this edge has the genus (p
            − 1)(q − 1)/2 = {((p - 1) * (q - 1)) / 2}, the number of its handles.
          </>
        ) : (
          <>
            One curve, and it is <b>not knotted</b>: it can be pulled into a plain circle.
          </>
        )}
      </Readout>
    </>
  );
}
