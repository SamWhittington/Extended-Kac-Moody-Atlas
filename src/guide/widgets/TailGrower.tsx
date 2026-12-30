import { useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { useEngine } from '../../ui/engine';
import { algebraName, int, subscript } from '../../ui/format';
import { DynkinDiagram } from '../../ui/sidebar/DynkinDiagram';
import { parseSpec } from '../../spec';
import { BLUE, Controls, CORAL, GOLD, GREEN, LINE, Range, Readout, Svg } from '../kit';

const HEADS = ['A1', 'A2', 'B3', 'G2', 'F4', 'E8'];
const LAST = 6;

/** Names such as E10 and E8++ in their typographic form. */
const alias = (name: string) => name.replace(/\d+/, (d) => subscript(d)).replace(/\+/g, '⁺');

/** The determinant of g^{+n} is −n det A(g): positive, zero and then ever more negative. */
export default function TailGrower() {
  const [head, setHead] = useState('E8');
  const [nodes, setNodes] = useState(0);
  const finite = parseSpec(head)!;
  const spec = nodes ? { ...finite, ext: nodes - 1 } : finite;
  const { data: info } = useEngine('info', 'describe', [spec]);
  if (!info) return null;
  const g = info.lattice.finiteCartanDeterminant;
  const determinant = (n: number) => (n ? -(n - 1) * g : g);
  const [low, unit] = [-(LAST - 1) * g, 120 / (LAST * g)];
  const y = (d: number) => 18 + (g - d) * unit;
  const colour = [GREEN, GOLD, CORAL][Math.min(nodes, 2)];
  const [p, q, z] = info.signature;
  return (
    <>
      <DynkinDiagram info={info} />
      <Svg height={182} label="The determinant along the tower">
        <path d={`M60 ${y(0)}H610`} stroke={LINE} />
        <text x={50} y={y(0) + 4} textAnchor="end" style={{ fill: '#8f98ab' }}>
          0
        </text>
        {Array.from({ length: LAST + 1 }, (_, n) => {
          const x = 100 + 78 * n;
          return (
            <g key={n} opacity={n === nodes ? 1 : n < nodes ? 0.75 : 0.45}>
              <path
                d={`M${x} ${y(0)}V${y(determinant(n))}`}
                stroke={[GREEN, GOLD, CORAL][Math.min(n, 2)]}
                strokeWidth={3}
              />
              <circle
                cx={x}
                cy={y(determinant(n))}
                r={6}
                fill={[GREEN, GOLD, CORAL][Math.min(n, 2)]}
              />
              <text x={x + 12} y={y(determinant(n)) + 4}>
                {int(determinant(n))}
              </text>
              <text x={x} y={y(low) + 32} textAnchor="middle" style={{ fill: '#cfd6e4' }}>
                {algebraName(n ? { ...finite, ext: n - 1 } : finite)}
              </text>
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Segmented
          label="Head"
          value={head}
          onChange={setHead}
          options={HEADS.map((h) => ({
            value: h,
            label: algebraName(parseSpec(h)!),
            title: `The tower over ${algebraName(parseSpec(h)!)}`,
          }))}
        />
        <Range
          label="Nodes added"
          value={nodes}
          min={0}
          max={LAST}
          title="The affine node, and then the nodes of the tail"
          onChange={setNodes}
        />
      </Controls>
      <Readout>
        <b style={{ color: colour }}>{algebraName(spec)}</b>
        {info.aliases.length > 0 && ` (${info.aliases.map(alias).join(', ')})`} · directions of
        space: <b>{p}</b>, of time: <b>{q}</b>, of no length: <b>{z}</b> · λ ={' '}
        <b>{info.coxeter.spectralRadius.toFixed(6)}</b>
        <span style={{ color: BLUE }}>
          {nodes > 1 && info.coxeter.spectralRadius > 1
            ? ' The Coxeter element now stretches.'
            : ''}
        </span>
      </Readout>
    </>
  );
}
