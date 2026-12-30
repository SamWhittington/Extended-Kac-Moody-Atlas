import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { Segmented } from '../../ui/controls/Segmented';
import { Controls, CORAL, Goal, GREEN, GREY, press, Svg, type Point } from '../kit';

interface Puzzle {
  name: string;
  nodes: Point[];
  bonds: [number, number][];
}

/** A row of nodes from (x, y), and the bonds along it. */
const row = (n: number, x: number, y: number): Point[] =>
  Array.from({ length: n }, (_, i) => [x + 66 * i, y]);
const chain = (n: number): [number, number][] =>
  Array.from({ length: n - 1 }, (_, i) => [i, i + 1]);

const PUZZLES: Puzzle[] = [
  {
    name: 'D₄⁽¹⁾',
    nodes: [
      [320, 100],
      [320, 34],
      [320, 166],
      [254, 100],
      [386, 100],
    ],
    bonds: [
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
    ],
  },
  {
    name: 'E₆⁽¹⁾',
    nodes: [...row(5, 188, 50), [320, 110], [320, 170]],
    bonds: [...chain(5), [2, 5], [5, 6]],
  },
  { name: 'E₈⁽¹⁾', nodes: [...row(8, 88, 70), [220, 136]], bonds: [...chain(8), [2, 8]] },
];

/** Numbers on an affine diagram, each half the sum of its neighbours: the coefficients of δ. */
export default function MarksPuzzle() {
  const [which, setWhich] = useState(0);
  const { nodes, bonds } = PUZZLES[which];
  const [numbers, setNumbers] = useState<number[]>(() => nodes.map(() => 1));
  const around = (i: number) =>
    bonds.reduce((s, [a, b]) => s + (a === i ? numbers[b] : b === i ? numbers[a] : 0), 0);
  const balanced = nodes.map((_, i) => 2 * numbers[i] === around(i));
  const done = balanced.every(Boolean) && numbers.includes(1);
  /** The numbers 1 to 9, round and round. */
  const change = (i: number, by: number) =>
    setNumbers(numbers.map((n, j) => (j === i ? ((n + by + 8) % 9) + 1 : n)));
  const open = (k: number) => {
    setWhich(k);
    setNumbers(PUZZLES[k].nodes.map(() => 1));
  };
  return (
    <>
      <Svg height={205} core={510} label="A diagram with a number on each node">
        {bonds.map(([a, b]) => (
          <path key={`${a},${b}`} d={`M${nodes[a]}L${nodes[b]}`} stroke={GREY} strokeWidth={2} />
        ))}
        {nodes.map(([x, y], i) => (
          <g
            key={i}
            {...press(`Node ${i + 1}, number ${numbers[i]}: one more`, () => change(i, 1))}
            onContextMenu={(e) => {
              e.preventDefault();
              change(i, -1);
            }}
          >
            <circle
              cx={x}
              cy={y}
              r={20}
              fill="#0b0f15"
              stroke={balanced[i] ? GREEN : CORAL}
              strokeWidth={2.5}
            />
            <text x={x} y={y + 5} textAnchor="middle" style={{ fontSize: 17 }}>
              {numbers[i]}
            </text>
          </g>
        ))}
      </Svg>
      <Controls>
        <Segmented
          label="Diagram"
          value={which}
          onChange={open}
          options={PUZZLES.map((p, k) => ({
            value: k,
            label: p.name,
            title: `The diagram of ${p.name}`,
          }))}
        />
        <Buttons
          actions={[
            {
              label: 'All ones',
              title: 'Begin again',
              onClick: () => setNumbers(nodes.map(() => 1)),
            },
          ]}
        />
      </Controls>
      <Goal done={done}>
        {done
          ? `Solved. These are the marks of ${PUZZLES[which].name}: δ is the sum of the simple roots, each taken so many times.`
          : 'Make every number half the sum of its neighbours, with the smallest numbers that do it: green nodes are balanced. A click adds one, and after 9 comes 1 again.'}
      </Goal>
    </>
  );
}
