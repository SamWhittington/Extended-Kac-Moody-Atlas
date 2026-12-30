import { useMemo, useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import {
  BLUE,
  Controls,
  CORAL,
  GOLD,
  GREEN,
  GREY,
  Range,
  Readout,
  Split,
  Svg,
  type Point,
} from '../kit';
import { epochs, OFF } from '../maths/kasner';

const CORNERS: Point[] = [
  [150, 24],
  [24, 242],
  [276, 242],
];
const COLOURS = [BLUE, CORAL, GREEN];
const place = (w: number[]): Point =>
  [0, 1].map((k) => w.reduce((s, x, i) => s + x * CORNERS[i][k], 0)) as Point;

/** The three axes of a universe on the way to its singularity, as a ball in a triangle. */
export default function KasnerBall() {
  const [u, setU] = useState(3.382);
  const [step, setStep] = useState(1);
  const all = useMemo(() => epochs(u + OFF, 26), [u]);
  const now = all[step - 1];
  const past = all.slice(0, step + 1).map((e) => place(e.at));
  // An era ends where u would fall below 1 and is inverted instead.
  const eras: number[] = [1];
  for (let i = 1; i < step; i++) {
    if (all[i - 1].u - 1 < 1) eras.push(1);
    else eras[eras.length - 1]++;
  }
  return (
    <>
      <Split>
        <Svg width={300} height={270} label="The ball in its triangle">
          {CORNERS.map((_, i) => (
            <path
              key={i}
              d={`M${CORNERS[(i + 1) % 3]}L${CORNERS[(i + 2) % 3]}`}
              stroke={COLOURS[i]}
              strokeWidth={now.wall === i ? 6 : 3}
              strokeLinecap="round"
            />
          ))}
          {past.slice(1).map((p, i) => (
            <path
              key={i}
              d={`M${past[i]}L${p}`}
              stroke="#fff"
              strokeOpacity={i === step - 1 ? 1 : Math.max(0.12, 0.5 - 0.05 * (step - i))}
              strokeWidth={2}
            />
          ))}
          <circle cx={past[step][0]} cy={past[step][1]} r={7} fill={GOLD} />
        </Svg>
        <Svg width={300} height={270} label="The exponents of the three axes">
          <path d="M20 156H280" stroke={GREY} />
          {now.exponents.map((p, i) => (
            <g key={i}>
              <rect
                x={45 + 80 * i}
                y={p > 0 ? 156 - 130 * p : 156}
                width={46}
                height={Math.abs(130 * p)}
                rx={4}
                fill={COLOURS[i]}
              />
              <text x={68 + 80 * i} y={p > 0 ? 146 - 130 * p : 174 - 130 * p} textAnchor="middle">
                {p.toFixed(3).replace('-', '−')}
              </text>
            </g>
          ))}
          {['Towards the beginning a direction', 'shrinks above the line and grows below it'].map(
            (line, i) => (
              <text
                key={line}
                x={150}
                y={246 + 17 * i}
                textAnchor="middle"
                style={{ fill: '#8f98ab', fontSize: 12 }}
              >
                {line}
              </text>
            ),
          )}
        </Svg>
      </Split>
      <Controls>
        <Range
          label="The first 𝑢"
          shown={u.toFixed(3)}
          value={u}
          min={1.05}
          max={8}
          step={0.001}
          title="It fixes the direction of the ball"
          onChange={(x) => {
            setU(x);
            setStep(1);
          }}
        />
        <Buttons
          actions={[
            {
              label: 'Next epoch',
              title: 'On to the next wall',
              disabled: step >= 24,
              onClick: () => setStep(step + 1),
            },
            { label: 'Start', title: 'Back to the first epoch', onClick: () => setStep(1) },
          ]}
        />
      </Controls>
      <Readout>
        Epoch {step}: u = <b>{now.u.toFixed(3)}</b>.{' '}
        {now.u >= 2
          ? 'The next one has u − 1.'
          : 'Below 2 the next one has 1/(u − 1), and a new era begins.'}{' '}
        Epochs in each era so far: <b>{eras.join(', ')}</b>
      </Readout>
    </>
  );
}
