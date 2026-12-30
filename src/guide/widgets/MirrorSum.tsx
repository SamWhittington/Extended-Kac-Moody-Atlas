import { useState } from 'react';
import { BLUE, Controls, GOLD, GREY, LINE, Range, Readout, Svg } from '../kit';

const TOP = 50;
/** Beyond the top the curves leave the picture, as they should. */
const y = (v: number) => 285 - (265 * Math.min(v, 4 * TOP)) / TOP;

/** The repulsion of ever more parallel mirrors, against π²/sin². */
export default function MirrorSum() {
  const [pairs, setPairs] = useState(0);
  const sum = (x: number) => {
    let s = 0;
    for (let n = -pairs; n <= pairs + 1; n++) s += 1 / (x - n) ** 2;
    return s;
  };
  const full = (x: number) => (Math.PI / Math.sin(Math.PI * x)) ** 2;
  const curve = (f: (x: number) => number) =>
    [-1, 0, 1]
      .map(
        (cell) =>
          `M${Array.from({ length: 119 }, (_, i) => cell + (i + 1) / 120)
            .map((x) => [320 + 200 * (x - 0.5), y(f(x))])
            .join('L')}`,
      )
      .join('');
  return (
    <>
      <Svg height={305} label="The potential between parallel mirrors">
        {[-1, 0, 1, 2].map((n) => (
          <path
            key={n}
            d={`M${320 + 200 * (n - 0.5)} 10V285`}
            stroke={Math.abs(n - 0.5) < pairs + 1 ? '#8f98ab' : LINE}
            strokeWidth={2}
          />
        ))}
        <path d="M10 285H630" stroke={GREY} />
        <path d={curve(full)} fill="none" stroke={GOLD} strokeWidth={6} strokeOpacity={0.35} />
        <path d={curve(sum)} fill="none" stroke={BLUE} strokeWidth={2.5} />
      </Svg>
      <Controls>
        <Range
          label="Mirrors that push"
          shown={2 * pairs + 2}
          value={pairs}
          min={0}
          max={40}
          title="How many mirrors push, counted from the middle"
          onChange={setPairs}
        />
      </Controls>
      <Readout>
        Half way between two mirrors the sum is <b>{sum(0.5).toFixed(4)}</b>. With all of them it is
        π² = <b>{(Math.PI ** 2).toFixed(4)}</b>. The golden curve is π²/sin²(πx).
      </Readout>
    </>
  );
}
