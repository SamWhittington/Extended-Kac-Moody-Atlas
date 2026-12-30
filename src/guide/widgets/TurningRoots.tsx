import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { subscript } from '../../ui/format';
import {
  BLUE,
  Controls,
  CORAL,
  GOLD,
  GREEN,
  GREY,
  LINE,
  Range,
  Readout,
  Split,
  Svg,
  useFrames,
  type Point,
} from '../kit';

const HUES = [BLUE, CORAL, GREEN, GOLD, '#b78bff', '#6fd3e0'];

/** The solutions of xᵐ = ε as ε goes once round 0, and the arcs between neighbours. */
export default function TurningRoots() {
  const [n, setN] = useState(4);
  const [angle, setAngle] = useState(0);
  const [target, setTarget] = useState(0);
  useFrames((dt) => setAngle(Math.min(target, angle + 130 * dt)), angle < target);
  const m = n + 1;
  const point = (k: number): Point => {
    const a = (2 * Math.PI * k + (angle * Math.PI) / 180) / m;
    return [150 + 105 * Math.cos(a), 150 - 105 * Math.sin(a)];
  };
  const turns = Math.floor(angle / 360 + 1e-9);
  const e = (angle * Math.PI) / 180;
  const image = (i: number) => {
    const j = (i + turns) % m;
    if (j < n) return `α${subscript(j + 1)}`;
    return ['−α₁', '−(α₁ + α₂)'][n - 1] ?? `−(α₁ + … + α${subscript(n)})`;
  };
  return (
    <>
      <Split>
        <Svg width={300} height={300} label="The small circle that ε goes round">
          <path d="M20 150H280M150 20V280" stroke={LINE} />
          <circle cx={150} cy={150} r={62} fill="none" stroke={GREY} strokeDasharray="4 5" />
          <circle cx={150} cy={150} r={5} fill={GREY} />
          <circle cx={150 + 62 * Math.cos(e)} cy={150 - 62 * Math.sin(e)} r={8} fill="#fff" />
          <text x={150 + 86 * Math.cos(e)} y={155 - 86 * Math.sin(e)} textAnchor="middle">
            ε
          </text>
          <text x={150} y={294} textAnchor="middle" style={{ fill: '#8f98ab' }}>
            the plane of ε
          </text>
        </Svg>
        <Svg width={300} height={300} label="The solutions of the equation">
          <path d="M20 150H280M150 20V280" stroke={LINE} />
          {Array.from({ length: n }, (_, i) => {
            const [a, b] = [point(i), point(i + 1)];
            return (
              <path key={i} d={`M${a}Q150 150 ${b}`} fill="none" stroke={HUES[i]} strokeWidth={3} />
            );
          })}
          {Array.from({ length: m }, (_, k) => {
            const home = (2 * Math.PI * k) / m;
            return (
              <circle
                key={k}
                cx={150 + 105 * Math.cos(home)}
                cy={150 - 105 * Math.sin(home)}
                r={11}
                fill="none"
                stroke={GREY}
              />
            );
          })}
          {Array.from({ length: m }, (_, k) => (
            <circle key={k} cx={point(k)[0]} cy={point(k)[1]} r={6} fill="#fff" />
          ))}
          <text x={150} y={294} textAnchor="middle" style={{ fill: '#8f98ab' }}>
            the plane of x, where x{'²³⁴⁵⁶⁷'[m - 2]} = ε
          </text>
        </Svg>
      </Split>
      <Controls>
        <Range
          label="Rank n"
          value={n}
          min={1}
          max={6}
          title="The equation is xⁿ⁺¹ = ε, for the algebra Aₙ"
          onChange={(k) => {
            setN(k);
            setAngle(0);
            setTarget(0);
          }}
        />
        <Range
          label="How far round"
          shown={`${angle.toFixed(0)}°`}
          value={angle}
          min={0}
          max={360 * m}
          title="How far ε has gone round 0"
          onChange={(a) => {
            setAngle(a);
            setTarget(a);
          }}
        />
        <Buttons
          actions={[
            {
              label: 'One turn',
              title: 'Take ε once round 0',
              disabled: angle >= 360 * m,
              onClick: () =>
                setTarget(Math.min(360 * m, 360 * (Math.floor(target / 360 + 1e-9) + 1))),
            },
          ]}
        />
      </Controls>
      <Readout>
        After {turns} full {turns === 1 ? 'turn' : 'turns'}:{' '}
        {Array.from({ length: n }, (_, i) => (
          <span key={i}>
            {i > 0 && ', '}
            <strong style={{ color: HUES[i] }}>α{subscript(i + 1)}</strong> → {image(i)}
          </span>
        ))}
        {turns === m && '. Everything is back: the order of the Coxeter element is n + 1.'}
      </Readout>
    </>
  );
}
