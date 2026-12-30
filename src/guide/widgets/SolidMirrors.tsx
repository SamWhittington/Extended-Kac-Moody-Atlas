import { useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { BLUE, Controls, CORAL, GOLD, GREEN, GREY, Legend, press, Readout, Svg } from '../kit';

type Place = 'sphere' | 'flat' | 'compact' | 'cusped' | 'infinite';

const PLACES: Record<Place, { colour: string; short: string; text: string }> = {
  sphere: {
    colour: GREEN,
    short: 'sphere',
    text: 'on the 3-sphere: a finite group, that of a regular solid in four dimensions',
  },
  flat: {
    colour: GOLD,
    short: 'flat space',
    text: 'in flat space: the group of the cubes that fill space',
  },
  compact: {
    colour: BLUE,
    short: 'hyperbolic, finite',
    text: 'in hyperbolic space, with a chamber of finite size',
  },
  cusped: {
    colour: CORAL,
    short: 'hyperbolic, with corners at infinity',
    text: 'in hyperbolic space, with a chamber of finite volume whose corners reach infinity',
  },
  infinite: {
    colour: GREY,
    short: 'hyperbolic, infinite volume',
    text: 'in hyperbolic space, with a chamber of infinite volume',
  },
};
const FAMOUS: Record<string, string> = {
  '3,3,3': 'It is the Weyl group of A₄, and the solid is the 5-cell.',
  '3,3,4': 'It is the Weyl group of B₄, and the solid is the 16-cell.',
  '4,3,3': 'It is the Weyl group of B₄, and the solid is the tesseract.',
  '3,4,3': 'It is the Weyl group of F₄, and the solid is the 24-cell.',
  '3,3,5': 'The solid is the 600-cell. The group is called H₄ and belongs to no algebra.',
  '5,3,3': 'The solid is the 120-cell. The group is called H₄ and belongs to no algebra.',
  '6,3,3': 'It is the Weyl group of G₂⁺¹.',
  '3,3,6': 'Its horoballs are packed as densely as horoballs can be.',
  '3,4,4': 'It belongs to the whole numbers of Gauss, m + n√−1.',
  '5,3,5': 'Dodecahedra fill the space, five round each edge.',
};

/** Where four mirrors in a row, with angles π/p, π/q, π/r, can be built. */
function place(p: number, q: number, r: number): Place {
  const [a, b] = [Math.sin(Math.PI / p) * Math.sin(Math.PI / r), Math.cos(Math.PI / q)];
  if (Math.abs(a - b) < 1e-9) return 'flat';
  if (a > b) return 'sphere';
  // The corners are finite, at infinity or beyond as three of the mirrors are on a sphere, a plane or neither.
  const least = Math.min(...[p, r].map((x) => 1 / x + 1 / q - 1 / 2));
  return least > 1e-9 ? 'compact' : least > -1e-9 ? 'cusped' : 'infinite';
}

const RANGE = [3, 4, 5, 6];

/** All groups [p, q, r], coloured by the space that they act on. */
export default function SolidMirrors() {
  const [q, setQ] = useState(3);
  const [[p, r], setPair] = useState([3, 5]);
  const here = place(p, q, r);
  return (
    <>
      <Svg width={600} core={416} height={250} label={`The groups [p, ${q}, r]`}>
        {RANGE.map((a, i) => (
          <g key={a}>
            {RANGE.map((b, j) => {
              const chosen = a === p && b === r;
              return (
                <g key={b} {...press(`[${a}, ${q}, ${b}]`, () => setPair([a, b]))}>
                  <rect
                    x={120 + 92 * j}
                    y={8 + 60 * i}
                    width={82}
                    height={52}
                    rx={9}
                    fill={PLACES[place(a, q, b)].colour}
                    fillOpacity={chosen ? 0.75 : 0.32}
                    stroke={chosen ? '#fff' : PLACES[place(a, q, b)].colour}
                    strokeWidth={chosen ? 2 : 1}
                  />
                  <text x={161 + 92 * j} y={39 + 60 * i} textAnchor="middle">
                    {a}, {q}, {b}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </Svg>
      <Legend items={Object.values(PLACES).map(({ colour, short }) => [colour, short])} />
      <Controls>
        <Segmented
          label="The middle number q"
          value={q}
          onChange={setQ}
          options={RANGE.map((n) => ({
            value: n,
            label: `q = ${n}`,
            title: `The groups [p, ${n}, r]`,
          }))}
        />
      </Controls>
      <Readout>
        <b>
          [{p}, {q}, {r}]
        </b>{' '}
        lives {PLACES[here].text}. {FAMOUS[[p, q, r].join()]}
      </Readout>
    </>
  );
}
