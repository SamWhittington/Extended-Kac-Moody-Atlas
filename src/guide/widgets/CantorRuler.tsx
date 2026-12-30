import { useState } from 'react';
import { BLUE, Controls, GOLD, Range, Readout, Svg } from '../kit';

const ROWS = 7;

/** A segment of which only the ends are kept, over and over, and its dimension. */
export default function CantorRuler() {
  const [share, setShare] = useState(33);
  // 33 per cent stands for the third of the set that Cantor described.
  const s = share === 33 ? 1 / 3 : share / 100;
  const rows: [number, number][][] = [[[0, 1]]];
  for (let n = 1; n < ROWS; n++)
    rows.push(
      rows[n - 1].flatMap(([a, w]): [number, number][] => [
        [a, s * w],
        [a + (1 - s) * w, s * w],
      ]),
    );
  const dimension = Math.log(2) / Math.log(1 / s);
  const kept = share === 33 ? '1/3' : s.toFixed(2);
  return (
    <>
      <Svg height={175} label="A Cantor set, step by step">
        {rows.map((row, n) =>
          row.map(([a, w], i) => (
            <rect
              key={`${n},${i}`}
              x={20 + 600 * a}
              y={8 + 23 * n}
              width={Math.max(600 * w, 0.6)}
              height={13}
              rx={600 * w > 8 ? 3 : 0}
              fill={n === ROWS - 1 ? GOLD : BLUE}
              fillOpacity={n === ROWS - 1 ? 1 : 0.25 + 0.08 * n}
            />
          )),
        )}
      </Svg>
      <Controls>
        <Range
          label="Share kept at each end"
          shown={share === 33 ? '1/3' : `${share}%`}
          value={share}
          min={5}
          max={50}
          title="Each piece leaves two copies of itself of this size"
          onChange={setShare}
        />
      </Controls>
      <Readout>
        Two copies, each <b>{kept}</b> as long. The dimension d solves 2 × ({kept})ᵈ = 1, so d = log
        2 / log (1 / ({kept})) ≈ <b>{dimension.toFixed(4)}</b>.
        {share === 50 && ' Nothing is taken away, and the segment has dimension 1.'}
      </Readout>
    </>
  );
}
