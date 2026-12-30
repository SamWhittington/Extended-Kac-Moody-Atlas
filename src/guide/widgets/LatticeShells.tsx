import { useMemo, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { superscript } from '../../ui/format';
import { BLUE, Controls, CORAL, GOLD, GREY, press, Range, Readout, Split, Svg } from '../kit';

/** Lattices of the plane with even norms: the Gram matrix of a basis. */
const LATTICES = {
  hexagonal: {
    label: 'A₂',
    gram: [
      [2, -1],
      [-1, 2],
    ],
    text: 'the root lattice of A₂',
  },
  square: {
    label: 'A₁ ⊕ A₁',
    gram: [
      [2, 0],
      [0, 2],
    ],
    text: 'the root lattice of A₁ × A₁',
  },
};
type Name = keyof typeof LATTICES;
const MOST = 13;

/** The points of a lattice by their distance from one of them, and the series that counts them. */
export default function LatticeShells() {
  const [name, setName] = useState<Name>('hexagonal');
  const [shell, setShell] = useState(1);
  const { gram, text } = LATTICES[name];
  const points = useMemo(() => {
    const [[a, b], [, c]] = gram;
    // The basis vectors as arrows with these lengths and this product.
    const [e, f] = [
      [Math.sqrt(a), 0],
      [b / Math.sqrt(a), Math.sqrt(c - (b * b) / a)],
    ];
    const range = Array.from({ length: 21 }, (_, i) => i - 10);
    return range.flatMap((m) =>
      range.map((n) => ({
        x: m * e[0] + n * f[0],
        y: m * e[1] + n * f[1],
        half: (a * m * m + 2 * b * m * n + c * n * n) / 2,
      })),
    );
  }, [gram]);
  const counts = Array.from({ length: MOST }, (_, k) => points.filter((p) => p.half === k).length);
  const most = Math.max(...counts.slice(1));
  const scale = 145 / Math.sqrt(2 * (MOST - 1));
  return (
    <>
      <Split>
        <Svg width={320} height={320} label="The lattice">
          <circle cx={160} cy={160} r={scale * Math.sqrt(2 * shell)} fill="none" stroke={GOLD} />
          {points
            .filter((p) => p.half < 15.5)
            .map(({ x, y, half }) => (
              <circle
                key={`${x},${y}`}
                cx={160 + scale * x}
                cy={160 - scale * y}
                r={half === shell ? 6 : 3.4}
                fill={half === shell ? GOLD : half ? BLUE : CORAL}
              />
            ))}
        </Svg>
        <Svg width={320} height={320} label="How many points at each distance">
          {counts.map((c, k) => (
            <g key={k} {...press(`Half the norm ${k}: ${c} points`, () => setShell(k))}>
              <rect x={14 + 23 * k} y={20} width={22} height={270} fill="transparent" />
              <rect
                x={17 + 23 * k}
                y={285 - (225 * c) / most}
                width={16}
                height={Math.max(1, (225 * c) / most)}
                rx={3}
                fill={k === shell ? GOLD : BLUE}
                fillOpacity={k === shell ? 1 : 0.6}
              />
              {c > 0 && (
                <text
                  x={25 + 23 * k}
                  y={278 - (225 * c) / most}
                  textAnchor="middle"
                  style={{ fontSize: 11 }}
                >
                  {c}
                </text>
              )}
              <text
                x={25 + 23 * k}
                y={303}
                textAnchor="middle"
                style={{ fill: '#8f98ab', fontSize: 11 }}
              >
                {k}
              </text>
            </g>
          ))}
          <path d="M14 285.500H314" stroke={GREY} />
        </Svg>
      </Split>
      <Controls>
        <Segmented
          label="Lattice"
          value={name}
          onChange={setName}
          options={(Object.keys(LATTICES) as Name[]).map((n) => ({
            value: n,
            label: LATTICES[n].label,
            title: LATTICES[n].text,
          }))}
        />
        <Range
          label="Half the squared length"
          value={shell}
          min={0}
          max={MOST - 1}
          title="Which circle of points to light"
          onChange={setShell}
        />
      </Controls>
      <Readout>
        Θ ={' '}
        {counts
          .slice(0, 8)
          .flatMap((c, k) =>
            c
              ? [`${k && c === 1 ? '' : c}${k === 0 ? '' : k === 1 ? 'q' : `q${superscript(k)}`}`]
              : [],
          )
          .join(' + ')}{' '}
        + … for {text}. On the golden circle: <b>{counts[shell]}</b>.
      </Readout>
    </>
  );
}
