import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { Chips } from '../../ui/controls/Chips';
import { BLUE, Controls, CORAL, Goal, GREY, Readout, Svg } from '../kit';

type Matrix = [number, number, number, number];
const times = ([a, b, c, d]: Matrix, [e, f, g, h]: Matrix): Matrix => [
  a * e + b * g,
  a * f + b * h,
  c * e + d * g,
  c * f + d * h,
];

/** The shortest sequence that repeats to this one. */
function primitive(eras: number[]): number[] {
  const period = eras.findIndex(
    (_, d) => d > 0 && eras.length % d === 0 && eras.every((a, i) => a === eras[i % d]),
  );
  return period > 0 ? eras.slice(0, period) : eras;
}

/** Lengths of eras, and what follows from them about the universe that repeats them. */
export default function EraBuilder() {
  const [chosen, setEras] = useState([3, 1]);
  const eras = primitive(chosen);
  const m = eras.reduce<Matrix>((p, a) => times(p, [a, 1, 1, 0]), [1, 0, 0, 1]);
  const trace = m[0] + m[3];
  const glide = eras.length % 2 === 1;
  const length = 2 * Math.log((trace + Math.sqrt(trace * trace + (glide ? 4 : -4))) / 2);
  // The forward end of the trajectory, from far down its continued fraction.
  let u = 1;
  for (let i = 40 * eras.length - 1; i >= 0; i--) u = eras[i % eras.length] + 1 / u;
  const full = glide ? [...eras, ...eras] : eras;
  const linking = glide ? 0 : eras.reduce((s, a, i) => s + (i % 2 ? -a : a), 0);
  const letters = full.flatMap((a, i) => Array<string>(a).fill(i % 2 ? 'R' : 'L'));
  const size = Math.min(30, 600 / letters.length);
  return (
    <>
      <Svg height={74} label="The word of the knot">
        {letters.map((l, i) => (
          <g key={i} opacity={glide && i >= letters.length / 2 ? 0.55 : 1}>
            <rect
              x={20 + i * size}
              y={20}
              width={size - 3}
              height={32}
              rx={5}
              fill={l === 'L' ? BLUE : CORAL}
              fillOpacity={0.8}
            />
            {size > 13 && (
              <text
                x={18.5 + (i + 0.5) * size}
                y={41}
                textAnchor="middle"
                style={{ fill: '#07090d', fontWeight: 700 }}
              >
                {l}
              </text>
            )}
          </g>
        ))}
        {!letters.length && (
          <text x={20} y={40} style={{ fill: GREY }}>
            No eras
          </text>
        )}
      </Svg>
      <Controls>
        <Chips
          label="Add an era"
          chosen={[]}
          onChoose={(a) => chosen.length < 8 && setEras([...chosen, a])}
          options={[1, 2, 3, 4, 5, 6].map((a) => ({
            value: a,
            label: `+ ${a}`,
            title: `Add an era of ${a} epochs`,
          }))}
        />
        <Buttons
          actions={[
            {
              label: 'Remove the last',
              title: 'Take the last era away',
              disabled: chosen.length < 2,
              onClick: () => setEras(chosen.slice(0, -1)),
            },
            {
              label: 'Just one',
              title: 'The golden universe, whose eras all have one epoch',
              onClick: () => setEras([1]),
            },
          ]}
        />
      </Controls>
      <Readout>
        Eras <b>{chosen.join(', ')}</b>, for ever
        {eras.length < chosen.length && `, which is ${eras.join(', ')} repeated`}. u ={' '}
        <b>{u.toFixed(6)}</b> · matrix ({m[0]}, {m[1]}; {m[2]}, {m[3]}), trace <b>{trace}</b> ·
        length <b>{length.toFixed(4)}</b> · turns round the trefoil:{' '}
        <b>{String(linking).replace('-', '−')}</b>
        {glide &&
          '. With an odd number of eras left and right change places after one period, and the knot takes two.'}
      </Readout>
      <Goal done={!glide && linking === 0}>
        Find a universe with an even number of eras whose knot does not wind round the trefoil at
        all.
      </Goal>
    </>
  );
}
