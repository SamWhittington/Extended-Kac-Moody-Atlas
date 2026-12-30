import { useState } from 'react';
import { fixed } from '../../ui/format';
import {
  Arrow,
  BLUE,
  Controls,
  CORAL,
  Goal,
  Handle,
  Range,
  Readout,
  Svg,
  type Point,
} from '../kit';

const O: Point = [320, 205];
const UNIT = 84;
const at = ([x, y]: Point): Point => [O[0] + UNIT * x, O[1] - UNIT * y];
const inner = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];
const A: Point = [1, 0];

/** The closed patterns of two arrows, by the product of their two whole numbers. */
const PATTERNS = ['A₁ × A₁', 'A₂', 'B₂', 'G₂'];
/** Places of the second arrow that make them with the first, up to the two signs. */
const PLACES: Point[] = [
  [1, 1],
  [0.5, 0.5],
  ...[Math.sqrt(3) / 2].flatMap((h): Point[] => [
    [0.5, h],
    [1.5, h],
    [0.5, h / 3],
  ]),
];

/** An arrow, moved to one of the good places if it is close to it. */
function settle([x, y]: Point): Point {
  const near = PLACES.find((q) => Math.hypot(Math.abs(x) - q[0], Math.abs(y) - q[1]) < 0.1);
  if (near) return [Math.sign(x) * near[0], Math.sign(y) * near[1]];
  return Math.abs(x) < 0.07 ? [0, y] : [x, y];
}

/** The two whole numbers of a pair, 2(a, b)/(a, a) and 2(a, b)/(b, b), and the pattern they make. */
function numbers(b: Point) {
  const pair = [A, b].map((n) => (2 * inner(A, b)) / inner(n, n));
  const whole = pair.every((x) => Math.abs(x - Math.round(x)) < 1e-6);
  const pattern = whole ? PATTERNS[Math.round(pair[0] * pair[1])] : undefined;
  return { pair, pattern };
}

/** Reflect two arrows in each other's mirrors, over and over. */
export default function RootGrower() {
  const [b, setB] = useState<Point>([-0.8, 1.3]);
  const [rounds, setRounds] = useState(3);
  const [found, setFound] = useState<string[]>([]);
  const { pair, pattern } = numbers(b);
  const move = ([x, y]: Point) => {
    const p = settle([(x - O[0]) / UNIT, (O[1] - y) / UNIT]);
    if (Math.hypot(...p) < 0.4) return;
    setB(p);
    const made = numbers(p).pattern;
    if (made) setFound([...new Set([...found, made])]);
  };
  const all = images([A, b], rounds);
  return (
    <>
      <Svg height={410} core={440} label="Two arrows and all their reflections">
        {[A, b].map((n, i) => {
          const s = 6 / Math.hypot(...n);
          return (
            <path
              key={i}
              d={`M${at([-n[1] * s, n[0] * s])}L${at([n[1] * s, -n[0] * s])}`}
              stroke={i ? CORAL : BLUE}
              strokeOpacity={0.5}
              strokeDasharray="6 6"
            />
          );
        })}
        <g opacity={pattern ? 0.6 : 0.4}>
          {all.map(({ at: r, from }) => (
            <Arrow key={r.join()} from={O} to={at(r)} colour={from ? CORAL : BLUE} />
          ))}
        </g>
        <Arrow from={O} to={at(A)} colour={BLUE} />
        <Arrow from={O} to={at(b)} colour={CORAL} />
        <Handle at={at(b)} onMove={move} label="The second arrow" colour={CORAL} />
      </Svg>
      <Controls>
        <Range
          label="Rounds of reflection"
          value={rounds}
          min={0}
          max={9}
          title="How often every arrow is reflected in both mirrors"
          onChange={setRounds}
        />
      </Controls>
      <Readout>
        <b>{all.length}</b> arrows. The two numbers are <b>{fixed(pair[0], 2)}</b> and{' '}
        <b>{fixed(pair[1], 2)}</b>
        {pattern ? `, both whole: this is ${pattern}.` : '.'}
      </Readout>
      <Goal done={found.length === 4}>
        {found.length === 4
          ? 'All four patterns found'
          : `Drag the coral arrow until the pattern closes up. ${found.length} of the 4 patterns found`}
        {found.length > 0 && `: ${found.join(', ')}`}.
      </Goal>
    </>
  );
}

/** All images of the arrows after so many rounds, up to 400, with the arrow that each comes from. */
function images(simple: Point[], rounds: number): { at: Point; from: number }[] {
  const key = (p: Point) => p.map((x) => Math.round(1e4 * x) + 0).join();
  const seen = new Map(simple.map((p, from) => [key(p), { at: p, from }]));
  for (let n = 0; n < rounds && seen.size < 400; n++)
    for (const { at: r, from } of [...seen.values()])
      for (const s of simple) {
        const c = (2 * inner(r, s)) / inner(s, s);
        const image: Point = [r[0] - c * s[0], r[1] - c * s[1]];
        if (!seen.has(key(image))) seen.set(key(image), { at: image, from });
      }
  return [...seen.values()];
}
