import { useState } from 'react';
import { polynomial } from '../../ui/format';
import { BLUE, CORAL, GOLD, Goal, GREY, LINE, press, Readout, Split, Svg } from '../kit';
import { rootsOf } from '../maths/polynomial';

const LEHMER = 1.17628;
/** Look for a polynomial whose roots leave the unit circle as little as can be. */
export default function SalemHunt() {
  const [half, setHalf] = useState([1, 0, 0, 0, 0]);
  const [best, setBest] = useState(Infinity);
  const all = [1, ...half, ...half.slice(0, 4).reverse(), 1];
  const roots = rootsOf(all);
  // Roots that meet on the circle are found less exactly.
  const measure = roots.reduce((m, z) => m * Math.max(1, Math.hypot(...z)), 1);
  const clean = measure < 1.02 ? 1 : measure;
  if (clean > 1 && clean < best - 1e-6) setBest(clean);
  const outside = roots.filter((z) => Math.hypot(...z) > 1.01).length;
  return (
    <>
      <Split>
        <Svg width={320} height={320} label="The roots of a polynomial about the unit circle">
          <path d="M0 160H320M160 0V320" stroke={LINE} />
          <circle cx={160} cy={160} r={108} fill="none" stroke={GREY} />
          {roots.map((z, i) => {
            const off = Math.abs(Math.hypot(...z) - 1) > 0.01;
            return (
              <circle
                key={i}
                cx={160 + 108 * z[0]}
                cy={160 - 108 * z[1]}
                r={off ? 7.5 : 5.5}
                fill={off ? CORAL : BLUE}
              />
            );
          })}
        </Svg>
        <Svg width={320} height={280} label="The coefficients: click to change one">
          {half.map((c, i) => (
            <g
              key={i}
              {...press(`Coefficient of t to the ${9 - i}: ${c}`, () =>
                setHalf(half.map((x, j) => (j === i ? ((x + 2) % 3) - 1 : x))),
              )}
            >
              <rect
                x={40}
                y={8 + 54 * i}
                width={240}
                height={44}
                rx={9}
                fill="#121823"
                stroke={c ? GOLD : LINE}
              />
              <text x={60} y={36 + 54 * i} style={{ fill: '#8f98ab', fontSize: 15 }}>
                {i < 4 ? `t${'⁹⁸⁷⁶'[i]} and t${['', '²', '³', '⁴'][i]}` : 't⁵'}
              </text>
              <text x={260} y={37 + 54 * i} textAnchor="end" style={{ fontSize: 19 }}>
                {String(c).replace('-', '−')}
              </text>
            </g>
          ))}
        </Svg>
      </Split>
      <Readout>
        <b>{polynomial(all)}</b>
        <br />
        Product of the sizes of the roots outside the circle: <b>{clean.toFixed(5)}</b>
        {outside === 1 &&
          clean > 1 &&
          '. Just one root is outside: up to its sign it is a Salem number.'}
        {best < Infinity && (
          <>
            {' '}
            · your least above 1: <b>{best.toFixed(5)}</b>
          </>
        )}
      </Readout>
      <Goal done={Math.abs(best - LEHMER) < 1e-4}>
        {Math.abs(best - LEHMER) < 1e-4
          ? 'You have found Lehmer’s number. Nobody has ever found a smaller one, for any polynomial.'
          : 'Find the smallest value above 1. In 1933 Derrick Lehmer got down to 1.17628.'}
      </Goal>
    </>
  );
}
