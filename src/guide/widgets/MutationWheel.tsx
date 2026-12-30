import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { Segmented } from '../../ui/controls/Segmented';
import { subscript } from '../../ui/format';
import { BLUE, Controls, CORAL, GOLD, Goal, GREY, Readout, Svg, type Point } from '../kit';

/** The exponents b and c of the two exchange rules, by the type of their Cartan matrix. */
const TYPES = [
  { label: 'A₂', b: 1, c: 1, period: 5 },
  { label: 'B₂', b: 1, c: 2, period: 6 },
  { label: 'G₂', b: 3, c: 1, period: 8 },
  { label: 'A₁⁽¹⁾', b: 2, c: 2, period: 0 },
  { label: 'hyperbolic', b: 3, c: 3, period: 0 },
];

/** x₁ = x₂ = 1 and x_{k−1} x_{k+1} = x_k^b + 1 or x_k^c + 1 by turns, with the denominators as roots. */
function sequence(b: number, c: number, count: number) {
  const x = [1n, 1n];
  const d = [
    [-1, 0],
    [0, -1],
  ];
  while (x.length < count) {
    const k = x.length - 1;
    const e = k % 2 ? c : b;
    x.push((x[k] ** BigInt(e) + 1n) / x[k - 1]);
    d.push(d[k - 1].map((n, i) => e * Math.max(0, d[k][i]) - n));
  }
  return { x, d };
}

const root = ([p, q]: number[]) =>
  [p && `${p === 1 ? '' : p}α₁`, q && `${q === 1 ? '' : q}α₂`].filter(Boolean).join(' + ');

/** Exchange one of two variables after the other. */
export default function MutationWheel() {
  const [type, setType] = useState(0);
  const [count, setCount] = useState(2);
  const [closed, setClosed] = useState<number[]>([]);
  const { label, b, c, period } = TYPES[type];
  const most = period ? period + 2 : 9;
  const { x, d } = sequence(b, c, count);
  /** Round a wheel, or out along a spiral that never closes. */
  const place = (k: number): Point => {
    const a = Math.PI / 2 - (2 * Math.PI * k) / (period || 6.5);
    const r = period ? 128 : 62 + 13.5 * k;
    return [220 + r * Math.cos(a), (period ? 165 : 172) - r * Math.sin(a)];
  };
  const places = Array.from({ length: period || most }, (_, k) => k);
  const next = () => {
    setCount(count + 1);
    if (period && count + 1 === period + 2) setClosed([...new Set([...closed, type])]);
  };
  const write = (n: bigint) => (n < 100000n ? String(n) : `${String(n).length} digits`);
  return (
    <>
      <Svg width={440} height={360} label="The cluster variables in turn">
        {places.map((k) => (
          <circle
            key={k}
            cx={place(k)[0]}
            cy={place(k)[1]}
            r={25}
            fill="none"
            stroke={GREY}
            strokeOpacity={0.6}
            strokeDasharray="4 5"
          />
        ))}
        {x.slice(1).map((_, k) => (
          <path key={k} d={`M${place(k)}L${place(k + 1)}`} stroke={GREY} strokeWidth={2} />
        ))}
        {x.slice(0, period || undefined).map((value, k) => {
          const [px, py] = place(k);
          const now = k === (count - 1) % (period || Infinity);
          return (
            <g key={k}>
              <circle
                cx={px}
                cy={py}
                r={25}
                fill="#0b0f15"
                stroke={now ? GOLD : k % 2 ? CORAL : BLUE}
                strokeWidth={2.5}
              />
              <text
                x={px}
                y={py + 6}
                textAnchor="middle"
                style={{ fontSize: value > 99999n ? 10 : value > 999n ? 14 : 17 }}
              >
                {write(value)}
              </text>
              <text
                x={px}
                y={py + 42}
                textAnchor="middle"
                style={{
                  fill: '#8f98ab',
                  fontSize: 12.5,
                  // A dark rim, where a line runs behind the name.
                  stroke: '#0a0e15',
                  strokeWidth: 5,
                  paintOrder: 'stroke',
                }}
              >
                {k < 2 ? `x${subscript(k + 1)}` : root(d[k])}
              </text>
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Segmented
          label="Type"
          value={type}
          onChange={(t) => {
            setType(t);
            setCount(2);
          }}
          options={TYPES.map((t, i) => ({
            value: i,
            label: t.label,
            title: `The exponents ${t.b} and ${t.c}`,
          }))}
        />
        <Buttons
          actions={[
            {
              label: 'Mutate',
              title: 'Replace the older of the two variables',
              disabled: count >= most,
              onClick: next,
            },
            { label: 'Again', title: 'Back to the first two', onClick: () => setCount(2) },
          ]}
        />
      </Controls>
      <Readout>
        {count > 2 && count <= most && (
          <>
            x{subscript(count)} = (x{subscript(count - 1)}
            {((count - 2) % 2 ? c : b) > 1 ? ['²', '³'][((count - 2) % 2 ? c : b) - 2] : ''} + 1) /
            x{subscript(count - 2)} = <b>{write(x[count - 1])}</b>.{' '}
          </>
        )}
        {period && count === most ? (
          <>
            After {period} steps the first two variables are back: type {label} has {period} of
            them.
          </>
        ) : (
          'The division always comes out whole.'
        )}
      </Readout>
      <Goal done={closed.length === 3}>
        Close the wheels of A₂, B₂ and G₂. {closed.length} of 3 so far.
      </Goal>
    </>
  );
}
