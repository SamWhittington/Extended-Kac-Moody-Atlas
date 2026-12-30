import { useMemo, useState } from 'react';
import { Field } from '../../ui/controls/Field';
import { Segmented } from '../../ui/controls/Segmented';
import { BLUE, Controls, CORAL, GOLD, GREEN, press, Range, Readout, Svg } from '../kit';
import { quadruple, swap } from '../maths/gasket';

/** Four circles that touch each other, by the curvatures of the first three. */
const STARTS = [
  [-1, 2, 2],
  [-2, 3, 6],
  [-3, 5, 8],
  [-6, 11, 14],
];

/** Apollonius' gasket: in every gap the circle that touches its three neighbours. */
export default function Gasket() {
  const [start, setStart] = useState(0);
  const [depth, setDepth] = useState(3);
  const [chosen, setChosen] = useState<number | null>(null);
  const circles = useMemo(() => {
    const first = quadruple(STARTS[start]);
    const out = first.map((c) => ({ c, level: 0 }));
    let layer = [{ q: first, last: -1 }];
    for (let n = 1; n <= depth; n++) {
      layer = layer.flatMap(({ q, last }) =>
        [0, 1, 2, 3].flatMap((i) => {
          if (i === last) return [];
          const next = swap(q, i);
          if (next[i][0] <= 0 || next[i][0] > 900 * -first[0][0]) return [];
          out.push({ c: next[i], level: n });
          return [{ q: next, last: i }];
        }),
      );
    }
    return out;
  }, [start, depth]);
  const scale = 205 * -STARTS[start][0];
  const picked = chosen === null ? null : circles[chosen];
  return (
    <>
      <Svg height={430} label="Circles that touch each other">
        {circles.map(({ c: [k, x, y], level }, i) => {
          const r = Math.abs(scale / k);
          const [cx, cy] = [320 + (scale * x) / k, 215 - (scale * y) / k];
          const colour = k < 0 ? '#5d6678' : [GOLD, BLUE, CORAL, GREEN][level % 4];
          return (
            <g
              key={i}
              {...(k > 0 ? press(`Circle of curvature ${Math.round(k)}`, () => setChosen(i)) : {})}
            >
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill={k < 0 ? 'none' : colour}
                fillOpacity={i === chosen ? 0.55 : 0.2}
                stroke={colour}
                strokeWidth={r < 4 ? 0.6 : 1.5}
              />
              {k > 0 && r > 9 && (
                <text
                  x={cx}
                  y={cy + Math.min(r, 34) * 0.17}
                  textAnchor="middle"
                  style={{ fontSize: Math.min(r * 0.72, 26) }}
                >
                  {Math.round(k)}
                </text>
              )}
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Field label="First curvatures">
          <Segmented
            label="First curvatures"
            value={start}
            onChange={(s) => {
              setStart(s);
              setChosen(null);
            }}
            options={STARTS.map((s, i) => ({
              value: i,
              label: s.join(', ').replace('-', '−'),
              title: 'The curvatures of three of the first four circles',
            }))}
          />
        </Field>
        <Range
          label="Rounds"
          value={depth}
          min={0}
          max={6}
          title="How often the gaps are filled"
          onChange={(d) => {
            setDepth(d);
            setChosen(null);
          }}
        />
      </Controls>
      <Readout>
        <b>{circles.length}</b> circles, without those too small to see. The number in a circle is
        its curvature, one over the radius.{' '}
        {picked ? (
          <>
            This one has curvature <b>{Math.round(picked.c[0])}</b>, a whole number like all the
            others.
          </>
        ) : (
          'Every one is whole.'
        )}
      </Readout>
    </>
  );
}
