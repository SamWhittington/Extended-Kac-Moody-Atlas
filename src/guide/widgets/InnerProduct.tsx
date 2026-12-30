import { useState } from 'react';
import { fixed } from '../../ui/format';
import {
  Arrow,
  BLUE,
  CORAL,
  GOLD,
  Goal,
  GREY,
  Handle,
  LINE,
  Readout,
  Svg,
  type Point,
} from '../kit';

const UNIT = 48;
const O: Point = [320, 196];
const at = ([x, y]: Point): Point => [O[0] + UNIT * x, O[1] - UNIT * y];
/** To the nearest quarter of a unit, so that right angles can be hit. */
const from = ([x, y]: Point): Point => {
  const snap = (t: number, most: number) => Math.max(-most, Math.min(most, Math.round(4 * t) / 4));
  return [snap((x - O[0]) / UNIT, 6), snap((O[1] - y) / UNIT, 4)];
};

/** A number in a product, in brackets if it is negative. */
const factor = (x: number) => (x < 0 ? `(−${-x})` : String(x));

/** The slice between two arrows about their common point. */
function wedge(a: Point, b: Point): string {
  const [p, q] = [a, b].map((v): Point =>
    at([v, v].map((u, k) => (0.75 * u[k]) / Math.hypot(...v)) as Point),
  );
  const left = a[0] * b[1] > a[1] * b[0];
  return `M${O}L${p}A${0.75 * UNIT} ${0.75 * UNIT} 0 0 ${left ? 0 : 1} ${q}Z`;
}

/** Two arrows to drag, and the shadow of one on the other. */
export default function InnerProduct() {
  const [a, setA] = useState<Point>([3, 1]);
  const [b, setB] = useState<Point>([1, 2.5]);
  const product = a[0] * b[0] + a[1] * b[1];
  const [la, lb] = [Math.hypot(...a), Math.hypot(...b)];
  const share = la ? product / (la * la) : 0;
  const shadow: Point = [share * a[0], share * a[1]];
  const angle =
    la && lb ? (Math.acos(Math.max(-1, Math.min(1, product / (la * lb)))) * 180) / Math.PI : 0;
  return (
    <>
      <Svg height={392} core={440} label="Two arrows a and b from one point">
        {Array.from({ length: 13 }, (_, i) => (
          <path
            key={i}
            d={`M${at([i - 6, -4])}L${at([i - 6, 4])}`}
            stroke={LINE}
            strokeWidth={i === 6 ? 2 : 0.8}
          />
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <path
            key={i}
            d={`M${at([-6, i - 4])}L${at([6, i - 4])}`}
            stroke={LINE}
            strokeWidth={i === 4 ? 2 : 0.8}
          />
        ))}
        {la * lb > 0 && <path d={wedge(a, b)} fill="#cfd6e4" fillOpacity={0.12} stroke={GREY} />}
        <path d={`M${at(b)}L${at(shadow)}`} stroke={GOLD} strokeDasharray="4 4" />
        <path
          d={`M${O}L${at(shadow)}`}
          stroke={GOLD}
          strokeWidth={9}
          strokeOpacity={0.45}
          strokeLinecap="round"
        />
        <Arrow from={O} to={at(a)} colour={BLUE} />
        <Arrow from={O} to={at(b)} colour={CORAL} />
        <Handle at={at(a)} onMove={(p) => setA(from(p))} label="The arrow a" step={UNIT / 4} />
        <Handle
          at={at(b)}
          onMove={(p) => setB(from(p))}
          label="The arrow b"
          colour={CORAL}
          step={UNIT / 4}
        />
        <text x={at(a)[0] + 20} y={at(a)[1]}>
          a
        </text>
        <text x={at(b)[0] + 20} y={at(b)[1]}>
          b
        </text>
      </Svg>
      <Readout>
        (a, b) = {factor(a[0])} × {factor(b[0])} + {factor(a[1])} × {factor(b[1])} ={' '}
        <b>{fixed(product, 2)}</b> · angle <b>{angle.toFixed(0)}°</b> · lengths{' '}
        <b>{la.toFixed(2)}</b> and <b>{lb.toFixed(2)}</b>
      </Readout>
      <Goal done={product === 0 && la * lb > 0}>
        Make the product zero without making either arrow zero, and look at the angle.
      </Goal>
    </>
  );
}
