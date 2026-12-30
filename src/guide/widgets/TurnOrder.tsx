import { useState } from 'react';
import { identity, mul, type Mat } from '../../math/forms';
import {
  Arrow,
  BLUE,
  Controls,
  CORAL,
  GOLD,
  GREEN,
  Range,
  Readout,
  Split,
  Svg,
  type Point,
} from '../kit';

/** Rotation by t about axis k of space. */
function about(k: number, t: number): Mat {
  const m = identity(3);
  const [i, j] = [(k + 1) % 3, (k + 2) % 3];
  [m[i][i], m[i][j], m[j][i], m[j][j]] = [Math.cos(t), -Math.sin(t), Math.sin(t), Math.cos(t)];
  return m;
}

const VIEW = mul(about(0, 0.5), about(1, -0.6));
/** The faces that look along each axis, both ways. */
const FACES = [0, 1, 2].flatMap((k) => [1, -1].map((s) => ({ k, s })));
const COLOURS = [CORAL, '#8f3f30', GREEN, '#1f7a5b', BLUE, '#33609c'];

function Cube({ turned, label }: { turned: Mat; label: string }) {
  const m = mul(VIEW, turned);
  const shown = FACES.map(({ k, s }, n) => {
    const [i, j] = [(k + 1) % 3, (k + 2) % 3];
    const corner = (a: number, b: number): Point => {
      const v = [0, 0, 0];
      [v[k], v[i], v[j]] = [s, a, b];
      const [x, y] = m.map((row) => row.reduce((t, c, l) => t + c * v[l], 0));
      return [150 + 68 * x, 130 - 68 * y];
    };
    return {
      depth: s * m[2][k],
      corners: [corner(1, 1), corner(-1, 1), corner(-1, -1), corner(1, -1)],
      colour: COLOURS[n],
    };
  }).filter((f) => f.depth > 0);
  // The axes stay where they are, and come out of the cube to the right and at the top.
  const axis = (k: number, from: number): Point => [
    150 + 68 * from * VIEW[0][k],
    130 - 68 * from * VIEW[1][k],
  ];
  return (
    <Svg width={300} height={272} label={label}>
      {shown.map((f) => (
        <path
          key={f.colour}
          d={`M${f.corners.join('L')}Z`}
          fill={f.colour}
          stroke="#07090d"
          strokeWidth={2}
          strokeLinejoin="round"
        />
      ))}
      {['x', 'y'].map((name, k) => (
        <g key={name}>
          <Arrow from={axis(k, 1)} to={axis(k, 1.75)} colour="#cfd6e4" />
          <text x={axis(k, 1.93)[0]} y={axis(k, 1.93)[1] + 5} textAnchor="middle">
            {name}
          </text>
        </g>
      ))}
      <text x={150} y={262} textAnchor="middle">
        {label}
      </text>
    </Svg>
  );
}

/** Two turns of a cube, made in either order. */
export default function TurnOrder() {
  const [angle, setAngle] = useState(90);
  const t = (angle * Math.PI) / 180;
  const [x, y] = [about(0, t), about(1, t)];
  const [xy, yx] = [mul(y, x), mul(x, y)];
  // The turn that takes one result to the other, by the trace of its matrix.
  const trace = xy.reduce((s, row, i) => s + row.reduce((u, c, j) => u + c * yx[i][j], 0), 0);
  const gap = Math.acos(Math.max(-1, Math.min(1, (trace - 1) / 2)));
  return (
    <>
      <Split>
        <Cube turned={xy} label="First about x, then about y" />
        <Cube turned={yx} label="First about y, then about x" />
      </Split>
      <Controls>
        <Range
          label="Angle of each turn"
          shown={`${angle}°`}
          value={angle}
          min={0}
          max={90}
          title="Both turns are by this angle"
          onChange={setAngle}
        />
      </Controls>
      <Readout>
        With t = {t.toFixed(3)} (in radians) the two results differ by a turn of{' '}
        <b>{gap.toFixed(4)}</b>, and t² is <b>{(t * t).toFixed(4)}</b>.
        <span style={{ color: GOLD }}>
          {' '}
          {angle > 0 && angle <= 12 && 'Nearly the same number.'}
        </span>
      </Readout>
    </>
  );
}
