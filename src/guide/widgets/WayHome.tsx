import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { Segmented } from '../../ui/controls/Segmented';
import { algebraName, alpha } from '../../ui/format';
import { parseSpec } from '../../spec';
import { buildAlgebra } from '../../engine/algebra/algebra';
import { Controls, CORAL, GOLD, Goal, GREEN, GREY, press, Readout, Svg, type Point } from '../kit';
import { pairing, reflect } from '../maths/roots';

const BOARDS: Record<string, { labels: string[]; nodes: Point[]; core: number }> = {
  'A1+1': {
    core: 340,
    labels: ['1', '0', '-1'],
    nodes: [
      [210, 90],
      [320, 90],
      [430, 90],
    ],
  },
  'A2+1': {
    core: 340,
    labels: ['1', '2', '0', '-1'],
    nodes: [
      [195, 52],
      [195, 142],
      [310, 97],
      [430, 97],
    ],
  },
  E8: {
    core: 540,
    labels: ['1', '2', '3', '4', '5', '6', '7', '8'],
    nodes: [
      [80, 60],
      [240, 140],
      [160, 60],
      [240, 60],
      [320, 60],
      [400, 60],
      [480, 60],
      [560, 60],
    ],
  },
};
const DEPTHS = { easy: 4, hard: 9 };

/** A root some reflections away from a simple one, never by a step that leads back. */
function lost(cartan: number[][], depth: number): number[] {
  let beta = cartan.map(() => 0);
  beta[Math.floor(Math.random() * beta.length)] = 1;
  for (let n = 0; n < depth; n++) {
    const up = cartan.flatMap((_, i) => (pairing(cartan, i, beta) < 0 ? [i] : []));
    if (!up.length) break;
    beta = reflect(cartan, up[Math.floor(Math.random() * up.length)], beta);
  }
  return beta;
}

/** Reflect a root, one node at a time, until a simple root is left. */
export default function WayHome() {
  const [name, setName] = useState('A2+1');
  const [level, setLevel] = useState<keyof typeof DEPTHS>('easy');
  const { cartan } = buildAlgebra(parseSpec(name)!);
  const [start, setStart] = useState(() => lost(cartan, DEPTHS.easy));
  const [path, setPath] = useState<number[]>([]);
  const beta = path.reduce((b, i) => reflect(cartan, i, b), start);
  const { labels, nodes, core } = BOARDS[name];
  const home = beta.reduce((s, c) => s + Math.abs(c), 0) === 1 && beta.includes(1);
  const best = depthOf(cartan, start);
  const deal = (n = name, l = level) => {
    setName(n);
    setLevel(l);
    setStart(lost(buildAlgebra(parseSpec(n)!).cartan, DEPTHS[l]));
    setPath([]);
  };
  return (
    <>
      <Svg height={190} core={core} label="The coefficients of a root on the diagram">
        {cartan.flatMap((row, i) =>
          row.flatMap((a, j) =>
            i < j && a
              ? [
                  <g key={`${i},${j}`}>
                    <path
                      d={`M${nodes[i]}L${nodes[j]}`}
                      stroke={GREY}
                      strokeWidth={a < -1 ? 9 : 2}
                    />
                    {a < -1 && (
                      <path d={`M${nodes[i]}L${nodes[j]}`} stroke="#0b0f15" strokeWidth={5} />
                    )}
                  </g>,
                ]
              : [],
          ),
        )}
        {nodes.map(([x, y], i) => {
          const p = pairing(cartan, i, beta);
          // The name stands above a node that has a neighbour below.
          const above = nodes.some(([a, b], j) => a === x && b > y && cartan[i][j]);
          return (
            <g
              key={i}
              {...press(
                `${alpha(labels[i])} occurs ${beta[i]} times: reflect in it`,
                () => !home && setPath([...path, i]),
              )}
            >
              <circle
                cx={x}
                cy={y}
                r={23}
                fill="#0b0f15"
                stroke={p > 0 ? GREEN : p < 0 ? CORAL : GREY}
                strokeWidth={2.5}
              />
              <text x={x} y={y + 6} textAnchor="middle" style={{ fontSize: 17 }}>
                {String(beta[i]).replace('-', '−')}
              </text>
              <text
                x={x}
                y={y + (above ? -31 : 41)}
                textAnchor="middle"
                style={{ fill: '#aab2c3' }}
              >
                {alpha(labels[i])}
              </text>
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Segmented
          label="Algebra"
          value={name}
          onChange={(n) => deal(n)}
          options={Object.keys(BOARDS).map((n) => ({
            value: n,
            label: algebraName(parseSpec(n)!),
            title: `A root of ${algebraName(parseSpec(n)!)}`,
          }))}
        />
        <Segmented
          label="Distance"
          value={level}
          onChange={(l) => deal(name, l)}
          options={[
            { value: 'easy', label: 'Near', title: 'A few reflections from home' },
            { value: 'hard', label: 'Far', title: 'More of them' },
          ]}
        />
        <Buttons
          actions={[
            {
              label: 'Undo',
              title: 'Take the last reflection back',
              disabled: !path.length,
              onClick: () => setPath(path.slice(0, -1)),
            },
            { label: 'New root', title: 'Deal another root', onClick: () => deal() },
          ]}
        />
      </Controls>
      <Readout>
        Reflections made: <b>{path.length}</b> · the root you were given has the depth <b>{best}</b>
      </Readout>
      <Goal done={home}>
        {home ? (
          path.length === best ? (
            <span style={{ color: GOLD }}>Home by a shortest way.</span>
          ) : (
            `Home, in ${path.length} steps where ${best} would do.`
          )
        ) : (
          'Click a node to reflect in it. Get down to a single 1 and all else 0. Green nodes lead towards home and coral ones away.'
        )}
      </Goal>
    </>
  );
}

/** Any reflection with a positive pairing takes a positive root one step nearer (Brink and Howlett). */
function depthOf(cartan: number[][], beta: number[]): number {
  let [b, steps] = [beta, 0];
  while (b.reduce((s, c) => s + c, 0) > 1) {
    b = reflect(
      cartan,
      cartan.findIndex((_, i) => pairing(cartan, i, b) > 0),
      b,
    );
    steps++;
  }
  return steps;
}
