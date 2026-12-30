import { useMemo, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { rootString } from '../../ui/format';
import { Arrow, BLUE, Controls, CORAL, GOLD, LINE, press, Readout, Svg, type Point } from '../kit';
import { orbit } from '../maths/roots';

/** Cartan matrices, and where the simple roots stand in the plane. */
const TYPES = {
  A2: {
    name: 'A₂',
    cartan: [
      [2, -1],
      [-1, 2],
    ],
    simple: [
      [1.5, 0],
      [-0.75, 1.299],
    ],
  },
  B2: {
    name: 'B₂',
    cartan: [
      [2, -1],
      [-2, 2],
    ],
    simple: [
      [1.5, 0],
      [-0.75, 0.75],
    ],
  },
  G2: {
    name: 'G₂',
    cartan: [
      [2, -3],
      [-1, 2],
    ],
    simple: [
      [0.866, 0],
      [-1.299, 0.75],
    ],
  },
} as const;
type Type = keyof typeof TYPES;

const O: Point = [320, 210];
const UNIT = 70;
const LABELS = ['1', '2'];
/** Where the figure begins: two roots whose sum is a root. */
const FIRST = [
  [1, 0],
  [0, 1],
];

/** Choose two roots, and see where the bracket of their root vectors lands. */
export default function RootBrackets() {
  const [type, setType] = useState<Type>('A2');
  const [chosen, setChosen] = useState(FIRST);
  const { cartan, simple } = TYPES[type];
  const roots = useMemo(
    () =>
      orbit(
        cartan.map((r) => [...r]),
        20,
      ),
    [cartan],
  );
  const at = (c: number[]): Point => {
    const [x, y] = [0, 1].map((k) => c[0] * simple[0][k] + c[1] * simple[1][k]);
    return [O[0] + UNIT * x, O[1] - UNIT * y];
  };
  const pick = (c: number[]) => setChosen(chosen.length === 1 ? [chosen[0], c] : [c]);
  const sum = chosen.length === 2 ? chosen[0].map((x, i) => x + chosen[1][i]) : null;
  const zero = sum?.every((x) => x === 0);
  const isRoot = sum && roots.some((r) => r.join() === sum.join());
  const colourOf = (c: number[]) =>
    isRoot && c.join() === sum.join()
      ? GOLD
      : ([BLUE, CORAL][chosen.findIndex((d) => d.join() === c.join())] ?? '#8f98ab');
  return (
    <>
      <Svg height={420} core={440} label="The roots, to choose two of">
        {roots.map((c) => (
          <path key={c.join()} d={`M${O}L${at(c)}`} stroke={LINE} strokeWidth={2} />
        ))}
        {chosen.map((c, i) => (
          <Arrow key={i} from={O} to={at(c)} colour={i ? CORAL : BLUE} />
        ))}
        {sum && !zero && (
          <>
            <path
              d={`M${at(chosen[0])}L${at(sum)}L${at(chosen[1])}`}
              fill="none"
              stroke="#5d6678"
              strokeDasharray="5 5"
            />
            <Arrow from={O} to={at(sum)} colour={isRoot ? GOLD : '#5d6678'} />
          </>
        )}
        <circle cx={O[0]} cy={O[1]} r={zero ? 11 : 6} fill={zero ? GOLD : '#8f98ab'} />
        {roots.map((c) => {
          const [x, y] = at(c);
          const [ux, uy] = [x - O[0], y - O[1]].map((d) => d / Math.hypot(x - O[0], y - O[1]));
          return (
            <g key={c.join()} {...press(rootString(c, LABELS), () => pick(c))}>
              <circle cx={x} cy={y} r={20} fill="transparent" />
              <circle cx={x} cy={y} r={8} fill={colourOf(c)} />
              <text
                x={x + 15 * ux}
                y={y + 19 * uy + 5}
                textAnchor={ux < -0.3 ? 'end' : ux > 0.3 ? 'start' : 'middle'}
                style={{ fill: '#aab2c3' }}
              >
                {rootString(c, LABELS)}
              </text>
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Segmented
          label="Algebra"
          value={type}
          onChange={(t) => {
            setType(t);
            setChosen(FIRST);
          }}
          options={(Object.keys(TYPES) as Type[]).map((t) => ({
            value: t,
            label: TYPES[t].name,
            title: `The roots of ${TYPES[t].name}`,
          }))}
        />
      </Controls>
      <Readout>
        {!sum && 'Now click a second root.'}
        {sum && zero && (
          <>
            The sum is 0: the bracket lies in the commuting part 𝔥, and with it these two make a
            copy of 𝔰𝔩₂.
          </>
        )}
        {sum && !zero && isRoot && (
          <>
            The sum <b>{rootString(sum, LABELS)}</b> is a root: the bracket is a multiple of its
            root vector, and not zero.
          </>
        )}
        {sum && !zero && !isRoot && (
          <>
            The sum <b>{rootString(sum, LABELS)}</b> is not a root: the bracket is zero. These two
            directions commute.
          </>
        )}
      </Readout>
    </>
  );
}
