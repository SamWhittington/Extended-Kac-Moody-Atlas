import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { fixed } from '../../ui/format';
import {
  BLUE,
  Controls,
  CORAL,
  GOLD,
  Goal,
  GREY,
  Handle,
  LINE,
  Readout,
  Split,
  Svg,
  type Point,
} from '../kit';

const [X0, Y0, UNIT] = [170, 290, 105];
const at = ([x, y]: Point): Point => [X0 + UNIT * x, Y0 - UNIT * y];
const inside = ([x, y]: Point) => Math.abs(x) <= 0.5 + 1e-9 && x * x + y * y >= 1 - 1e-9;

/** The shape τ of a lattice, and the two moves that change its basis only. */
export default function LatticeFold() {
  const [tau, setTau] = useState<Point>([0.92, 0.4]);
  const [word, setWord] = useState<string[]>([]);
  const [x, y] = tau;
  const size = x * x + y * y;
  const go = (to: Point, letter: string) => {
    setTau(to);
    setWord([letter, ...word].slice(0, 12));
  };
  // Drawn with the area of its cell fixed.
  const scale = 46 / Math.sqrt(y);
  const cells = Array.from({ length: 41 }, (_, i) => i - 20);
  // Where τ stands, or the nearest place in the picture if it has left it.
  const [px, py] = at(tau);
  const spot: Point = [Math.max(12, Math.min(328, px)), Math.max(12, py)];
  const gone = spot[0] !== px || spot[1] !== py;
  return (
    <>
      <Split>
        <Svg width={340} height={330} label="The upper half plane">
          <path
            d={`M${at([-0.5, 3])}V${at([-0.5, Math.sqrt(3) / 2])[1]}A${UNIT} ${UNIT} 0 0 1 ${at([0.5, Math.sqrt(3) / 2])}V${at([0.5, 3])[1]}Z`}
            fill={GOLD}
            fillOpacity={0.18}
            stroke={GOLD}
          />
          <path d={`M0 ${Y0}H340`} stroke={GREY} />
          <path
            d={`M${at([-1, 0])}A${UNIT} ${UNIT} 0 0 1 ${at([1, 0])}`}
            fill="none"
            stroke={LINE}
          />
          {[-1, 0, 1].map((n) => (
            <text
              key={n}
              x={at([n, 0])[0]}
              y={Y0 + 18}
              textAnchor="middle"
              style={{ fill: '#8f98ab' }}
            >
              {String(n).replace('-', '−')}
            </text>
          ))}
          <Handle
            at={spot}
            label="The point τ"
            colour={inside(tau) ? GOLD : BLUE}
            onMove={([a, b]) => {
              setTau([
                Math.max(-1.55, Math.min(1.55, (a - X0) / UNIT)),
                Math.max(0.06, (Y0 - b) / UNIT),
              ]);
              setWord([]);
            }}
          />
          <text
            x={spot[0] + (spot[0] > 200 ? -16 : 16)}
            y={spot[1] + (spot[1] < 30 ? 22 : -10)}
            textAnchor={spot[0] > 200 ? 'end' : 'start'}
          >
            {gone ? 'τ is further out' : 'τ'}
          </text>
        </Svg>
        <Svg width={340} height={330} label="The lattice of τ">
          <defs>
            <clipPath id="lattice">
              <rect width={340} height={330} rx={10} />
            </clipPath>
          </defs>
          <g clipPath="url(#lattice)">
            {cells.flatMap((m) =>
              cells.map((n) => (
                <circle
                  key={`${m},${n}`}
                  // Each row begins near the middle, however far τ has gone.
                  cx={170 + scale * (m + n * x - Math.round(n * x))}
                  cy={165 - scale * n * y}
                  r={3.5}
                  fill={GREY}
                />
              )),
            )}
            <path d={`M170 165H${170 + scale}`} stroke={CORAL} strokeWidth={3} />
            <path
              d={`M170 165L${170 + scale * x} ${165 - scale * y}`}
              stroke={BLUE}
              strokeWidth={3}
            />
          </g>
          <text x={176 + scale} y={184} style={{ fill: CORAL }}>
            1
          </text>
          <text x={178 + scale * x} y={158 - scale * y} style={{ fill: BLUE }}>
            τ
          </text>
        </Svg>
      </Split>
      <Controls>
        <Buttons
          actions={[
            {
              label: 'τ − 1',
              title: 'Another second arrow for the same lattice',
              onClick: () => go([x - 1, y], 'T⁻¹'),
            },
            {
              label: 'τ + 1',
              title: 'Another second arrow for the same lattice',
              onClick: () => go([x + 1, y], 'T'),
            },
            {
              label: '−1/τ',
              title: 'Exchange the two arrows, and turn the lattice so that the new first one is 1',
              onClick: () => go([-x / size, y / size], 'S'),
            },
          ]}
        />
      </Controls>
      <Readout>
        τ ={' '}
        <b>
          {fixed(x, 3)} + {fixed(y, 3)}i
        </b>
        {word.length > 0 && <> · moves, the latest on the left: {word.join(' ')}</>}
      </Readout>
      <Goal done={inside(tau) && word.length > 0}>
        Drag τ low down, and then bring it into the golden region with the three buttons alone.
        Every lattice has a place there.
      </Goal>
    </>
  );
}
