import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { BLUE, Controls, CORAL, GOLD, Goal, GREEN, GREY, Split, Svg, type Point } from '../kit';

/** The position r^turns f^flips of the triangle. */
interface Position {
  turns: number;
  flips: number;
}

const NAMES = [
  ['e', 'r', 'r²'],
  ['f', 'rf', 'r²f'],
];
const nameOf = ({ turns, flips }: Position) => NAMES[flips][turns];

const turn = ({ turns, flips }: Position): Position => ({ turns: (turns + 1) % 3, flips });
/** f r^k = r^{−k} f. */
const flip = ({ turns, flips }: Position): Position => ({
  turns: (3 - turns) % 3,
  flips: 1 - flips,
});

const around = (r: number, k: number): Point => {
  const a = -Math.PI / 2 - (2 * Math.PI * k) / 3;
  return [150 + r * Math.cos(a), 150 + r * Math.sin(a)];
};
/** In the map of the group the flips stand within the turns, each beside its partner under f. */
const placeOf = ({ turns, flips }: Position): Point =>
  flips ? around(52, (3 - turns) % 3) : around(118, turns);

const ALL: Position[] = [0, 1].flatMap((flips) => [0, 1, 2].map((turns) => ({ turns, flips })));

/** Turning and flipping a triangle, beside the map of its six positions. */
export default function TriangleMoves() {
  const [at, setAt] = useState<Position>({ turns: 0, flips: 0 });
  // The same position as f^flips r^angle, so that every move is seen as just what it is.
  const [angle, setAngle] = useState(0);
  const [seen, setSeen] = useState<string[]>(['e']);
  const [moves, setMoves] = useState('');
  const go = (to: Position, letter: string) => {
    setAt(to);
    setMoves((letter + moves).slice(0, 14));
    setSeen([...new Set([...seen, nameOf(to)])]);
  };
  const path = (p: Position, q: Position) => `M${placeOf(p)}L${placeOf(q)}`;
  return (
    <>
      <Split>
        <Svg width={300} height={225} label="A triangle with coloured corners">
          <path
            d={`M${around(112, 0)}L${around(112, 1)}L${around(112, 2)}Z`}
            fill="none"
            stroke={GREY}
            strokeDasharray="4 5"
          />
          <g
            style={{
              transformOrigin: '150px 150px',
              transform: `scaleX(${at.flips ? -1 : 1}) rotate(${-120 * angle}deg)`,
              transition: 'transform 0.5s ease',
            }}
          >
            <path
              d={`M${around(100, 0)}L${around(100, 1)}L${around(100, 2)}Z`}
              fill="rgba(90,162,255,0.16)"
              stroke={BLUE}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {[BLUE, CORAL, GOLD].map((c, k) => (
              <circle key={c} cx={around(100, k)[0]} cy={around(100, k)[1]} r={13} fill={c} />
            ))}
            <text x={150} y={166} textAnchor="middle" style={{ fontSize: 44, fontWeight: 700 }}>
              R
            </text>
          </g>
        </Svg>
        <Svg width={300} height={225} label="The map of the six positions">
          {ALL.map((p) => (
            <g key={nameOf(p)} fill="none" strokeWidth={2} opacity={0.75}>
              <path d={path(p, turn(p))} stroke={BLUE} />
              {!p.flips && <path d={path(p, flip(p))} stroke={CORAL} />}
            </g>
          ))}
          {ALL.map((p) => {
            const [x, y] = placeOf(p);
            const here = nameOf(p) === nameOf(at);
            return (
              <g key={nameOf(p)}>
                <circle
                  cx={x}
                  cy={y}
                  r={17}
                  fill={here ? GOLD : seen.includes(nameOf(p)) ? GREEN : '#1b2230'}
                />
                <text
                  x={x}
                  y={y + 4.5}
                  textAnchor="middle"
                  style={{ fill: here || seen.includes(nameOf(p)) ? '#07090d' : '#8f98ab' }}
                >
                  {nameOf(p)}
                </text>
              </g>
            );
          })}
        </Svg>
      </Split>
      <Controls>
        <Buttons
          actions={[
            {
              label: 'Turn (r)',
              title: 'A third of a full turn, anticlockwise',
              onClick: () => {
                go(turn(at), 'r');
                setAngle(angle + (at.flips ? -1 : 1));
              },
            },
            {
              label: 'Flip (f)',
              title: 'A reflection in the upright line',
              onClick: () => go(flip(at), 'f'),
            },
            {
              label: 'Start again',
              title: 'Back to the first position',
              onClick: () => {
                setAt({ turns: 0, flips: 0 });
                setAngle(0);
                setSeen(['e']);
                setMoves('');
              },
            },
          ]}
        />
      </Controls>
      <Goal done={seen.length === 6}>
        {seen.length === 6
          ? 'All six positions found. No sequence of moves leads to a seventh.'
          : `Reach every position: ${seen.length} of 6 so far.`}
        {moves && ` Your moves, the latest on the left: ${moves}`}
      </Goal>
    </>
  );
}
