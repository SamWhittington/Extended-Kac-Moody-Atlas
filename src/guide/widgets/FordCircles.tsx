import { useMemo, useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { BLUE, Controls, CORAL, gcd, GOLD, GREY, press, Range, Readout, Svg } from '../kit';

const FLOOR = 300;
type Fraction = [number, number];

/** The fractions whose circles show, of radius 1/2q² above p/q. */
function shown(centre: number, width: number): Fraction[] {
  const out: Fraction[] = [];
  const least = width / 640;
  for (let q = 1; 1 / (2 * q * q) > 0.7 * least && q < 4000; q++) {
    const reach = width / 2 + 1 / (2 * q * q);
    for (let p = Math.ceil((centre - reach) * q); p <= (centre + reach) * q; p++)
      if (gcd(p, q) === 1) out.push([p, q]);
  }
  return out;
}

/** Whether two circles touch: |ps − qr| = 1. */
const touch = ([p, q]: Fraction, [r, s]: Fraction) => Math.abs(p * s - q * r) === 1;

const write = ([p, q]: Fraction) => `${p}/${q}`.replace('-', '−');
const letters = (f: Fraction) => write(f).length;

/** The fractions to name on the line: the simplest first, and no others too near to them or the edge. */
function named(all: Fraction[], centre: number, scale: number): Fraction[] {
  const out: Fraction[] = [];
  for (const f of all)
    if (
      Math.abs(f[0] / f[1] - centre) * scale < 300 &&
      out.every(
        (g) => Math.abs(f[0] / f[1] - g[0] / g[1]) * scale > 8 + 4 * (letters(f) + letters(g)),
      )
    )
      out.push(f);
  return out;
}

/** x = [a₀; a₁, a₂, …]. */
function continued([p, q]: Fraction): string {
  const out: number[] = [];
  while (q) {
    const a = Math.floor(p / q);
    out.push(a);
    [p, q] = [q, p - a * q];
  }
  return `[${out[0]}${out.length > 1 ? `; ${out.slice(1).join(', ')}` : ''}]`;
}

/** A circle on every fraction. They never overlap. */
export default function FordCircles() {
  const [centre, setCentre] = useState(0.5);
  const [zoom, setZoom] = useState(0);
  const [picked, setPicked] = useState<Fraction>([1, 2]);
  const width = 1.25 / 2 ** zoom;
  const all = useMemo(() => shown(centre, width), [centre, width]);
  const scale = 640 / width;
  const [p, q] = picked;
  return (
    <>
      <Svg height={335} label="Ford circles above the number line">
        {all.map(([a, b]) => {
          const r = scale / (2 * b * b);
          const x = 320 + (a / b - centre) * scale;
          const font = Math.min(20, (2.8 * r) / letters([a, b]));
          const own = a === p && b === q;
          const next = touch([a, b], picked);
          const colour = own ? GOLD : next ? CORAL : BLUE;
          return (
            <g
              key={`${a}/${b}`}
              {...press(`${a}/${b}`, () => {
                setPicked([a, b]);
                setCentre(a / b);
              })}
            >
              <circle
                cx={x}
                cy={FLOOR - r}
                r={r}
                fill={colour}
                fillOpacity={r > 200 ? 0.1 : own || next ? 0.4 : 0.16}
                stroke={colour}
                strokeWidth={r < 3 ? 0.5 : 1.4}
              />
              {font > 8 && r < 3000 && Math.abs(x - 320) < 300 && (
                <text
                  x={x}
                  y={Math.max(FLOOR - r, 26) + 5}
                  textAnchor="middle"
                  style={{ fontSize: font }}
                >
                  {write([a, b])}
                </text>
              )}
            </g>
          );
        })}
        <path d={`M0 ${FLOOR}H640`} stroke={GREY} strokeWidth={1.5} />
        {named(all, centre, scale).map(([a, b]) => (
          <text
            key={`${a}/${b}`}
            x={320 + (a / b - centre) * scale}
            y={FLOOR + 22}
            textAnchor="middle"
            style={{ fill: '#8f98ab', fontSize: 13 }}
          >
            {write([a, b])}
          </text>
        ))}
      </Svg>
      <Controls>
        <Range
          label="Magnification"
          shown={`${Math.round(2 ** zoom)}×`}
          value={zoom}
          min={0}
          max={14}
          step={0.25}
          title="Enlarge the picture about its middle"
          onChange={setZoom}
        />
        <Buttons
          actions={[
            {
              label: 'Go to the golden ratio less 1',
              title: '0.618…, which keeps as far from all fractions as a number can',
              onClick: () => {
                setCentre((Math.sqrt(5) - 1) / 2);
                setZoom(Math.max(zoom, 5));
                setPicked([5, 8]);
              },
            },
          ]}
        />
      </Controls>
      <Readout>
        The circle on{' '}
        <b>
          {p}/{q}
        </b>{' '}
        has the radius 1/(2 × {q}²). It touches the coral ones, those r/s with {p} × s − {q} × r =
        ±1. As a continued fraction {p}/{q} = <b>{continued(picked)}</b>.
      </Readout>
    </>
  );
}
