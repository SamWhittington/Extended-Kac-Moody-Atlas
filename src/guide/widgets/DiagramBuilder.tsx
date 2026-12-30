import { useMemo, useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { algebraName } from '../../ui/format';
import { parseSpec } from '../../spec';
import {
  ARROWS,
  BLUE,
  Controls,
  GOLD,
  Goal,
  GREY,
  pointIn,
  press,
  Readout,
  Svg,
  type Point,
} from '../kit';
import { classify, type Bond } from '../maths/diagrams';

/** The bonds that a click runs through: none, single, then double, triple and quadruple. */
const BONDS: (Bond | null)[] = [
  null,
  [1, 1],
  [1, 2],
  [2, 1],
  [1, 3],
  [3, 1],
  [2, 2],
  [1, 4],
  [4, 1],
];

/** Nodes settle on the dots of the sheet, so many units apart. */
const GRID = 44;
const settle = (p: Point) => p.map((x) => Math.round(x / GRID) * GRID) as Point;

const START: { nodes: Point[]; bonds: Record<string, Bond> } = {
  nodes: [
    [3 * GRID, 2 * GRID],
    [4 * GRID, 2 * GRID],
    [5 * GRID, 2 * GRID],
  ],
  bonds: { '0,1': [1, 1], '1,2': [1, 1] },
};

/** Draw a diagram, and learn at once what kind of algebra it belongs to. */
export default function DiagramBuilder() {
  const [nodes, setNodes] = useState(START.nodes);
  const [bonds, setBonds] = useState(START.bonds);
  const [held, setHeld] = useState<number | null>(2);
  const [found, setFound] = useState<string[]>([]);

  const kind = useMemo(() => classify(nodes.length, bonds), [nodes.length, bonds]);
  const step = GOALS.find((g) => !found.includes(g)) ?? null;
  if (step && kind.name === step) setFound([...found, step]);

  const add = (at: Point) => {
    const p = settle(at);
    const inside = p[0] > 0 && p[0] < 14 * GRID && p[1] > 0 && p[1] < 5 * GRID;
    if (!inside || nodes.length >= 12 || nodes.some((q) => q.join() === p.join())) return;
    // A node placed while another is held is joined to it.
    if (held !== null) setBonds({ ...bonds, [`${held},${nodes.length}`]: [1, 1] });
    setHeld(nodes.length);
    setNodes([...nodes, p]);
  };
  /** Change the line between two nodes to the next kind. */
  const change = (key: string) => {
    const now = BONDS.findIndex((b) => b?.join() === bonds[key]?.join());
    const next = BONDS[(now + 1) % BONDS.length];
    const others = Object.fromEntries(Object.entries(bonds).filter(([k]) => k !== key));
    setBonds(next ? { ...others, [key]: next } : others);
  };
  // Besides the lines that are there, those that could join the ringed node to others near it.
  const lines = nodes.flatMap((a, i) =>
    nodes.flatMap((b, j) => {
      const key = `${i},${j}`;
      const near = Math.hypot(a[0] - b[0], a[1] - b[1]) < 2.3 * GRID;
      return i < j && (bonds[key] || (near && (i === held || j === held)))
        ? [{ a, b, i, j, key }]
        : [];
    }),
  );
  const remove = () => {
    if (held === null) return;
    const shifted = Object.entries(bonds).flatMap(([key, bond]) => {
      const ends = key.split(',').map(Number);
      return ends.includes(held) ? [] : [[ends.map((e) => (e > held ? e - 1 : e)).join(), bond]];
    });
    setNodes(nodes.filter((_, i) => i !== held));
    setBonds(Object.fromEntries(shifted));
    setHeld(null);
  };
  return (
    <>
      <Svg
        width={14 * GRID}
        core={10 * GRID}
        height={5 * GRID}
        label="A diagram to build"
        tabIndex={0}
        onClick={(e) => (e.target as Element).closest('[role=button]') || add(pointIn(e))}
        onKeyDown={(e) => {
          // An arrow key adds a node beside the ringed one.
          const by = ARROWS[e.key];
          if (!by || held === null) return;
          e.preventDefault();
          add([nodes[held][0] + GRID * by[0], nodes[held][1] + GRID * by[1]]);
        }}
      >
        {Array.from({ length: 13 * 4 }, (_, i) => (
          <circle
            key={i}
            cx={(1 + (i % 13)) * GRID}
            cy={(1 + Math.floor(i / 13)) * GRID}
            r={1.6}
            fill={GREY}
          />
        ))}
        {lines.map(({ a, b, i, j, key }) => (
          <g key={key} {...press(`Line between nodes ${i + 1} and ${j + 1}`, () => change(key))}>
            <path d={`M${a}L${b}`} stroke="transparent" strokeWidth={22} />
            {bonds[key] ? (
              <BondLines a={a} b={b} bond={bonds[key]} />
            ) : (
              <path d={`M${a}L${b}`} stroke={GREY} strokeDasharray="1 5" />
            )}
          </g>
        ))}
        {nodes.map((p, i) => (
          <g key={i} {...press(`Node ${i + 1}`, () => setHeld(held === i ? null : i))}>
            <circle cx={p[0]} cy={p[1]} r={15} fill="transparent" />
            {held === i && (
              <circle cx={p[0]} cy={p[1]} r={18} fill="none" stroke={GOLD} strokeWidth={2} />
            )}
            <circle cx={p[0]} cy={p[1]} r={11} fill={BLUE} />
          </g>
        ))}
      </Svg>
      <Controls>
        <Buttons
          actions={[
            {
              label: 'Remove the ringed node',
              title: 'Take away the node that is ringed, with its lines',
              disabled: held === null,
              onClick: remove,
            },
            {
              label: 'Clear',
              title: 'Begin with an empty sheet',
              onClick: () => {
                setNodes([]);
                setBonds({});
                setHeld(null);
              },
            },
          ]}
        />
      </Controls>
      <Readout>
        <b>{kind.name ? algebraName(parseSpec(kind.name)!) : (kind.label ?? '…')}</b> · {kind.text}
        {kind.signature && (
          <>
            {' '}
            Signature ({kind.signature.filter((x, i) => i < 2 || x).join(', ')}), determinant{' '}
            {String(kind.determinant).replace('-', '−')}.
          </>
        )}
      </Readout>
      <Goal done={!step}>
        {step
          ? `${found.length ? 'Good. Now add to it until you have' : 'Build'} ${algebraName(parseSpec(step)!)}${step === 'E8' ? ': a row of seven, and one more node below the third.' : step === 'E8+0' ? ': one more node, at the end of the long arm.' : ', the algebra that is also called E₁₀.'}`
          : 'You have walked from the largest exceptional algebra to E₁₀ in ten dots.'}
      </Goal>
    </>
  );
}

const GOALS = ['E8', 'E8+0', 'E8+1'];

/** The lines of a bond, with an arrow towards the shorter root. */
function BondLines({ a, b, bond: [p, q] }: { a: Point; b: Point; bond: Bond }) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const length = Math.hypot(dx, dy);
  const many = p === q ? p : p * q;
  // cartan[i][j] = −p is the larger where node i is the shorter root.
  const back = p > q;
  return (
    <g
      transform={`translate(${a[0]} ${a[1]}) rotate(${(Math.atan2(dy, dx) * 180) / Math.PI})`}
      stroke={GREY}
      strokeWidth={2}
      fill="none"
    >
      {Array.from({ length: many }, (_, k) => (
        <path key={k} d={`M10 ${4.5 * (k - (many - 1) / 2)}H${length - 10}`} />
      ))}
      {p !== q && (
        <path
          d={`M${length / 2 + (back ? 5 : -5)} -9l${back ? -10 : 10} 9l${back ? 10 : -10} 9`}
          stroke="#cfd6e4"
        />
      )}
      {p === q && p === 2 && (
        <path
          d={`M${length * 0.35 + 5} -8l-9 8l9 8M${length * 0.65 - 5} -8l9 8l-9 8`}
          stroke="#cfd6e4"
        />
      )}
    </g>
  );
}
