import { useState } from 'react';
import { BLUE, Controls, CORAL, GOLD, Range, Readout, Svg, type Point } from '../kit';

const O: Point = [320, 215];
const HALF = 200;

/** Whole products of the two Cartan numbers, and the algebras that have them. */
const NAMES: Record<number, string> = {
  0: 'A₁ × A₁: two mirrors at right angles',
  1: 'A₂: mirrors at 60°',
  2: 'B₂: mirrors at 45°',
  3: 'G₂: mirrors at 30°',
  4: 'the affine A₁⁽¹⁾ or A₂⁽²⁾: parallel mirrors',
  5: 'hyperbolic: the mirrors no longer meet',
  6: 'hyperbolic: the mirrors no longer meet',
  7: 'hyperbolic: the mirrors no longer meet',
  8: 'hyperbolic: the mirrors no longer meet',
  9: 'hyperbolic; for the Cartan numbers 3 and 3 the coefficients are Fibonacci numbers',
};

/**
 * The roots of two mirrors, both of norm 2, over the basis α₁ + α₂ (up) and α₂ − α₁ (across). With
 * (α₁, α₂) = −√p the form is x²(1 + √p/2) + y²(1 − √p/2) on x(α₂ − α₁) + y(α₁ + α₂), halved.
 */
export default function ThreeWorlds() {
  const [p, setP] = useState(1);
  const c = Math.sqrt(p);
  // As large as the ellipse allows, and small enough for a few roots of an infinite system.
  const scale = Math.max(p > 4 ? 34 : 46, c < 2 ? Math.min(80, 92 * Math.sqrt(2 - c)) : 0);
  const at = ([a, b]: Point): Point => [O[0] + scale * (b - a), O[1] - scale * (a + b)];
  const roots = orbit(c);
  const real = curve(c, scale);
  // Directions of no length: x²(2 + c) = y²(c − 2).
  const slope = p > 4 ? Math.sqrt((c + 2) / (c - 2)) : null;
  const whole = Number.isInteger(p);
  return (
    <>
      <Svg height={430} core={430} label="The roots of two mirrors">
        <defs>
          <clipPath id="worlds">
            <rect x={0} y={O[1] - HALF} width={640} height={2 * HALF} />
          </clipPath>
        </defs>
        <g clipPath="url(#worlds)">
          {slope && (
            <>
              <path
                d={`M${O}L${O[0] - 640 / slope} ${O[1] - 640}H${O[0] + 640 / slope}ZM${O}L${O[0] - 640 / slope} ${O[1] + 640}H${O[0] + 640 / slope}Z`}
                fill={GOLD}
                fillOpacity={0.12}
              />
              <path
                d={`M${O[0] - 640 / slope} ${O[1] - 640}L${O[0] + 640 / slope} ${O[1] + 640}M${O[0] + 640 / slope} ${O[1] - 640}L${O[0] - 640 / slope} ${O[1] + 640}`}
                stroke={GOLD}
              />
            </>
          )}
          {p === 4 && <path d={`M${O[0]} 0V430`} stroke={GOLD} />}
          {imaginary(p).map((r) => {
            const [x, y] = at(r);
            return <circle key={r.join()} cx={x} cy={y} r={3} fill={GOLD} />;
          })}
          <path d={real} fill="none" stroke="#5d6678" strokeWidth={1.5} />
          {roots.map((r, i) => {
            const [x, y] = at(r);
            return <circle key={i} cx={x} cy={y} r={4.5} fill={i % 2 && p !== 1 ? CORAL : BLUE} />;
          })}
          {(
            [
              [1, 0],
              [0, 1],
            ] as Point[]
          ).map((r, i) => (
            <g key={i}>
              <path d={`M${O}L${at(r)}`} stroke={i ? CORAL : BLUE} strokeWidth={2.5} />
              <circle cx={at(r)[0]} cy={at(r)[1]} r={7} fill={i ? CORAL : BLUE} />
            </g>
          ))}
        </g>
        <text x={at([1, 0])[0] - 14} y={at([1, 0])[1] + 4} textAnchor="end">
          α₁
        </text>
        <text x={at([0, 1])[0] + 14} y={at([0, 1])[1] + 4}>
          α₂
        </text>
        {p >= 4 && (
          <text
            x={O[0] + (slope ? HALF / slope : scale) + 16}
            y={O[1] - HALF + 16}
            style={{ fill: GOLD }}
          >
            {p === 4 ? 'δ, 2δ, 3δ, …' : 'imaginary roots'}
          </text>
        )}
      </Svg>
      <Controls>
        <Range
          label="Product of the two Cartan numbers"
          shown={p.toFixed(whole ? 0 : 2)}
          value={p}
          min={0}
          max={9}
          step={0.05}
          title="0 to 3: finite; 4: affine; above 4: hyperbolic"
          onChange={(x) => setP(Math.abs(x - Math.round(x)) < 0.08 ? Math.round(x) : x)}
        />
      </Controls>
      <Readout>
        {p < 4
          ? 'The real roots stand on an ellipse'
          : p === 4
            ? 'The real roots stand on two parallel lines'
            : 'The real roots stand on a hyperbola'}
        {whole ? (
          <>
            . This is <b>{NAMES[p]}</b>.
          </>
        ) : (
          '. No algebra has this value: the product must be whole.'
        )}
      </Readout>
    </>
  );
}

/** Images of both simple roots, by turns along the orbits of the two reflections. */
function orbit(c: number): Point[] {
  const s1 = ([a, b]: Point): Point => [c * b - a, b];
  const s2 = ([a, b]: Point): Point => [a, c * a - b];
  const out: Point[] = [];
  for (
    let k = 0,
      [r, s]: Point[] = [
        [1, 0],
        [0, 1],
      ];
    k < 12;
    k++
  ) {
    out.push(r, s, [-r[0], -r[1]], [-s[0], -s[1]]);
    [r, s] = k % 2 ? [s1(r), s2(s)] : [s2(r), s1(s)];
  }
  return out;
}

/** The imaginary roots, for the two symmetric cases that have them: all vectors with a² + b² ≤ √p·ab. */
function imaginary(p: number): Point[] {
  if (p !== 4 && p !== 9) return [];
  const range = Array.from({ length: 13 }, (_, i) => i - 6);
  return range.flatMap((a) =>
    range.flatMap((b): Point[] => (a * b && a * a + b * b <= Math.sqrt(p) * a * b ? [[a, b]] : [])),
  );
}

/** The vectors of norm 2, as a path. */
function curve(c: number, scale: number): string {
  // a² + b² − c·ab = 1 with x = b − a, y = a + b: x²(2 + c)/4 + y²(2 − c)/4 = 1.
  const piece = (sign: number) => {
    const points: Point[] = [];
    for (let i = -100; i <= 100; i++) {
      const y = (i / 100) * (c < 2 ? Math.min(2 / Math.sqrt(2 - c), 12) : 12);
      const x = Math.sqrt(Math.max(0, (4 - y * y * (2 - c)) / (2 + c)));
      points.push([O[0] + sign * scale * x, O[1] - scale * y]);
    }
    return `M${points.join('L')}`;
  };
  return piece(1) + piece(-1);
}
