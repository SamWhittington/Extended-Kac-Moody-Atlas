import { useState } from 'react';
import { GOLD, Goal, GREY, Handle, Readout, Svg, type Point } from '../kit';

/** The three ways to join four pins in pairs. */
const WAYS = [
  [
    [0, 1],
    [2, 3],
  ],
  [
    [1, 2],
    [3, 0],
  ],
  [
    [0, 2],
    [1, 3],
  ],
];
/** Joints nearer to each other than this have met. */
const MET = 5;

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const middle = (...p: Point[]): Point =>
  [0, 1].map((k) => p.reduce((s, q) => s + q[k], 0) / p.length) as Point;

/** One step of Weiszfeld towards the point with the least sum of distances from three others. */
function towards(x: Point, to: Point[]): Point {
  const w = to.map((q) => 1 / Math.max(distance(x, q), 1e-3));
  const total = w.reduce((s, v) => s + v, 0);
  return [0, 1].map((k) => to.reduce((s, q, i) => s + w[i] * q[k], 0) / total) as Point;
}

/** The least film of one shape: two joints, each to a pair of pins and to one another. */
function relax(pins: Point[], [a, b]: number[][]) {
  let [p, q] = [a, b].map((pair) => middle(...pair.map((i) => pins[i]), middle(...pins)));
  for (let n = 0; n < 400; n++) {
    p = towards(p, [...a.map((i) => pins[i]), q]);
    q = towards(q, [...b.map((i) => pins[i]), p]);
  }
  const films: [Point, Point][] = [
    ...a.map((i): [Point, Point] => [p, pins[i]]),
    ...b.map((i): [Point, Point] => [q, pins[i]]),
    [p, q],
  ];
  return { joints: [p, q], films, length: films.reduce((s, [x, y]) => s + distance(x, y), 0) };
}

const isOpen = ({ joints: [p, q] }: ReturnType<typeof relax>) => distance(p, q) > MET;

/** Four pins between two plates of glass, and the soap film that joins them. */
export default function SoapPins() {
  const [pins, setPins] = useState<Point[]>([
    [200, 70],
    [200, 290],
    [450, 290],
    [450, 70],
  ]);
  // The film keeps its shape until its joints meet, even where another one would be shorter.
  const [way, setWay] = useState(0);
  const [jumps, setJumps] = useState(0);
  const shapes = WAYS.map((w) => relax(pins, w));
  const { films, length } = shapes[way];
  const others = [0, 1, 2]
    .filter((k) => k !== way)
    .sort((a, b) => shapes[a].length - shapes[b].length);
  const other = shapes[others[0]];
  const move = (i: number) => (to: Point) => {
    const next = pins.map((p, j) => (j === i ? to : p));
    setPins(next);
    const all = WAYS.map((w) => relax(next, w));
    if (isOpen(all[way])) return;
    const free = others.filter((k) => isOpen(all[k]));
    if (!free.length) return;
    setWay(free.reduce((a, b) => (all[a].length < all[b].length ? a : b)));
    setJumps(jumps + 1);
  };
  return (
    <>
      <Svg height={360} core={440} label="Four pins joined by a soap film">
        <defs>
          <linearGradient
            id="soap"
            gradientUnits="userSpaceOnUse"
            x1="110"
            y1="20"
            x2="530"
            y2="340"
          >
            {['#8fd3ff', '#cfa9ff', '#ffc9a3', '#9ff0d0', '#8fd3ff'].map((c, i) => (
              <stop key={i} offset={i / 4} stopColor={c} />
            ))}
          </linearGradient>
        </defs>
        {other.films.map(([a, b], i) => (
          <path key={i} d={`M${a}L${b}`} stroke={GREY} strokeOpacity={0.7} strokeDasharray="4 6" />
        ))}
        {[14, 4.5].map((width) => (
          <path
            key={width}
            d={films.map(([a, b]) => `M${a}L${b}`).join('')}
            stroke="url(#soap)"
            strokeOpacity={width > 9 ? 0.16 : 1}
            strokeWidth={width}
            strokeLinecap="round"
          />
        ))}
        {pins.map((p, i) => (
          <Handle key={i} at={p} onMove={move(i)} label={`Pin ${i + 1}`} colour={GOLD} />
        ))}
      </Svg>
      <Readout>
        Length of the film: <b>{length.toFixed(0)}</b>. The dashed shape would have{' '}
        <b>{other.length.toFixed(0)}</b>
        {other.length < length - 0.5
          ? ', which is less, but the film cannot get there without growing first.'
          : '.'}
      </Readout>
      <Goal done={jumps > 0}>
        {jumps
          ? 'The two joints met, and the film jumped to its other shape.'
          : 'Push the pins together from left and right until the film jumps to another shape.'}
      </Goal>
    </>
  );
}
