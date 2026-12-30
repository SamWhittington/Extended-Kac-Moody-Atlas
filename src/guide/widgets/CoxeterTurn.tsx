import { useState } from 'react';
import type { AlgebraSpec } from '../../engine/api';
import { Buttons } from '../../ui/controls/Buttons';
import { Segmented } from '../../ui/controls/Segmented';
import { useEngine } from '../../ui/engine';
import { algebraName } from '../../ui/format';
import { parseSpec, specName } from '../../spec';
import { Canvas, Controls, Range, Readout, useFrames } from '../kit';

const SIZE = 520;
const TYPES = ['A4', 'D4', 'F4', 'E6', 'E8'].map((n) => parseSpec(n)!);
const HUES = [212, 12, 158, 42, 280, 190, 330, 95];

/** The roots in a plane of the Coxeter element; every orbit moves on by the same angle. */
export default function CoxeterTurn() {
  const [spec, setSpec] = useState<AlgebraSpec>(TYPES[4]);
  const [plane, setPlane] = useState(0);
  const [steps, setSteps] = useState(0);
  const [shown, setShown] = useState(0);
  const name = specName(spec);
  const { data: info } = useEngine('info', 'describe', [spec]);
  const h = info?.finite?.coxeterNumber ?? 1;
  const angles = info?.coxeter.planeAngles ?? [];
  const m = Math.round(((angles[plane] ?? 0) * h) / (2 * Math.PI));
  const { data, current } = useEngine('scene', 'rootScene', [
    spec,
    { depth: 99, signed: true, prune: false, layout: 'coxeter', plane, edges: 'coxeter' },
  ]);
  // The picture glides to the number of steps asked for.
  useFrames((dt) => setShown(Math.min(steps, shown + 2.2 * dt)), shown < steps);

  const paint = (g: CanvasRenderingContext2D) => {
    if (!data) return;
    g.translate(SIZE / 2, SIZE / 2);
    const scale = SIZE / 2.18;
    const { positions, edges, count } = data;
    const at = (i: number) => [positions[3 * i] * scale, -positions[3 * i + 1] * scale];
    // Orbits of w: the components of its edges.
    const next = new Map<number, number[]>();
    for (let e = 0; e < edges.length; e += 2)
      for (const [a, b] of [
        [edges[e], edges[e + 1]],
        [edges[e + 1], edges[e]],
      ])
        next.set(a, [...(next.get(a) ?? []), b]);
    const ring = new Int32Array(count).fill(-1);
    let rings = 0;
    for (let i = 0; i < count; i++) {
      if (ring[i] >= 0) continue;
      const queue = [i];
      ring[i] = rings;
      for (const a of queue)
        for (const b of next.get(a) ?? []) {
          if (ring[b] >= 0) continue;
          ring[b] = rings;
          queue.push(b);
        }
      rings++;
    }
    g.lineWidth = 1.2;
    for (let e = 0; e < edges.length; e += 2) {
      const [[a, b], [c, d]] = [at(edges[e]), at(edges[e + 1])];
      g.strokeStyle = `hsl(${HUES[ring[edges[e]] % 8]} 75% 62% / 0.5)`;
      g.beginPath();
      g.moveTo(a, b);
      g.lineTo(c, d);
      g.stroke();
    }
    for (let i = 0; i < count; i++) {
      const [x, y] = at(i);
      g.fillStyle = `hsl(${HUES[ring[i] % 8]} 75% 62%)`;
      g.beginPath();
      g.arc(x, y, 3.6, 0, 7);
      g.fill();
    }
    // One root of each orbit is carried round, that which stands highest at first.
    g.rotate((2 * Math.PI * m * shown) / h);
    for (let r = 0; r < rings; r++) {
      const [x, y] = Array.from({ length: count }, (_, i) => i)
        .filter((i) => ring[i] === r)
        .map(at)
        .reduce((p, q) => (q[1] < p[1] ? q : p));
      g.fillStyle = '#fff';
      g.shadowColor = `hsl(${HUES[r % 8]} 90% 65%)`;
      g.shadowBlur = 16;
      g.beginPath();
      g.arc(x, y, 7.5, 0, 7);
      g.fill();
    }
  };
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label={`The roots of ${name} in a plane of the Coxeter element`}
        paint={paint}
      />
      <Controls>
        <Segmented
          label="Algebra"
          value={name}
          onChange={(n) => {
            setSpec(parseSpec(n)!);
            setPlane(0);
            setSteps(0);
            setShown(0);
          }}
          options={TYPES.map((s) => ({
            value: specName(s),
            label: algebraName(s),
            title: `The roots of ${algebraName(s)}`,
          }))}
        />
        {angles.length > 1 && (
          <Range
            label="Plane"
            shown={`exponent ${m}`}
            value={plane}
            min={0}
            max={Math.max(0, angles.length - 1)}
            title="The Coxeter element turns several planes, each by an angle of its own"
            onChange={(p) => {
              setPlane(p);
              setSteps(0);
              setShown(0);
            }}
          />
        )}
        <Buttons
          actions={[
            {
              label: 'Apply w',
              title: 'Act with the Coxeter element on every root',
              onClick: () => setSteps(steps + 1),
            },
            {
              label: 'A full round',
              title: 'As many steps as the Coxeter number',
              onClick: () => setSteps(steps + h),
            },
          ]}
        />
      </Controls>
      <Readout>
        {current && data && <b>{data.count} roots</b>} · w turns this plane by{' '}
        {m === 1 ? '' : `${m} × `}360° / {h} = <b>{+((360 * m) / h).toFixed(1)}°</b> · steps so far:{' '}
        <b>{steps}</b>
        {steps > 0 &&
          shown === steps &&
          steps % h === 0 &&
          '. Every root is back where it started.'}
      </Readout>
    </>
  );
}
