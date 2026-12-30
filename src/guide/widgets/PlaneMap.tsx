import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import { Segmented } from '../../ui/controls/Segmented';
import { fixed } from '../../ui/format';
import { Canvas, Controls, Readout, useFrames, type Point } from '../kit';

const [W, H] = [640, 460];
const HUES = [212, 12, 42, 158, 280, 330];

/**
 * The constants of McMullen's map for three members of the series. Those of E₁₀ belong to t = 1/λ: with
 * t = λ the cusp of its cubic draws every real point in, and nothing is left to see. `middle` and `unit`
 * are the point in the middle of the picture and the pixels to a unit there.
 */
const MAPS = {
  E4: { label: 'E₄ (finite)', a: -1, b: 1, middle: [1.75, 2.65], unit: 150 },
  E9: { label: 'E₉ (affine)', a: 0.25, b: -0.25, middle: [0.5, 0.35], unit: 85 },
  E10: { label: 'E₁₀ (hyperbolic)', a: 0.0837358, b: -0.4994965, middle: [0, 0], unit: 62 },
};
type Member = keyof typeof MAPS;

/** Points to look at before the reader has dropped any; those of E₄ circle about its fixed point. */
const FIRST: Point[] = [
  [0.75, 0.45],
  [1.05, 0.65],
  [1.4, 0.95],
  [1.85, 1.3],
  [2.4, 1.8],
];
const GOLDEN = (1 + Math.sqrt(5)) / 2;
const firstOf = (member: Member): Point[] =>
  member === 'E4' ? [0.12, 0.3, 0.55, 0.9].map((s) => [GOLDEN + s, GOLDEN + 1]) : FIRST;

/** Points of the plane under f(x, y) = (a + y, b + y/x), again and again. */
export default function PlaneMap() {
  const [member, setMember] = useState<Member>('E9');
  const [seeds, setSeeds] = useState(FIRST);
  const [steps, setSteps] = useState(400);
  const { a, b, middle, unit } = MAPS[member];
  const digits = member === 'E4' ? 0 : member === 'E9' ? 2 : 5;
  useFrames((dt) => setSteps(Math.min(4000, steps + 260 * dt)), steps < 4000 && member !== 'E4');
  const place = ([x, y]: Point): Point => [
    W / 2 + unit * (x - middle[0]),
    H / 2 - unit * (y - middle[1]),
  ];
  const paint = (g: CanvasRenderingContext2D) => {
    const origin = place([0, 0]);
    g.strokeStyle = '#1b2230';
    g.beginPath();
    g.moveTo(0, origin[1]);
    g.lineTo(W, origin[1]);
    g.moveTo(origin[0], 0);
    g.lineTo(origin[0], H);
    g.stroke();
    seeds.forEach((seed, i) => {
      let [x, y] = seed;
      g.strokeStyle = g.fillStyle = `hsl(${HUES[i % 6]} 85% 66%)`;
      const dots = new Path2D();
      g.beginPath();
      for (let n = 0; n < steps; n++) {
        const [px, py] = place([x, y]);
        if (member === 'E4') {
          g.lineTo(px, py);
          dots.moveTo(px, py);
          dots.arc(px, py, 5, 0, 7);
        } else g.fillRect(px - 0.9, py - 0.9, 1.8, 1.8);
        [x, y] = [a + y, b + y / x];
        if (!Number.isFinite(x + y)) break;
      }
      // The way of a point that comes back.
      g.globalAlpha = 0.45;
      g.stroke();
      g.globalAlpha = 1;
      g.fill(dots);
      g.strokeStyle = '#fff';
      g.beginPath();
      g.arc(...place(seed), 8, 0, 7);
      g.stroke();
    });
  };
  const drop = ([x, y]: Point, down: boolean) => {
    if (down)
      setSeeds([
        ...seeds.slice(-5),
        [middle[0] + (x - W / 2) / unit, middle[1] + (H / 2 - y) / unit],
      ]);
  };
  return (
    <>
      <Canvas
        width={W}
        height={H}
        label="Orbits of the map in the plane"
        paint={paint}
        onPoint={drop}
      />
      <Controls>
        <Segmented
          label="Member"
          value={member}
          onChange={(m) => {
            setMember(m);
            setSeeds(firstOf(m));
            setSteps(m === 'E4' ? 12 : 400);
          }}
          options={(Object.keys(MAPS) as Member[]).map((m) => ({
            value: m,
            label: MAPS[m].label,
            title: `a = ${MAPS[m].a}, b = ${MAPS[m].b}`,
          }))}
        />
        <Buttons
          actions={[{ label: 'Clear', title: 'Take all points away', onClick: () => setSeeds([]) }]}
        />
      </Controls>
      <Readout>
        Click to drop a point. a = <b>{fixed(a, digits)}</b>, b = <b>{fixed(b, digits)}</b>.{' '}
        {member === 'E4'
          ? 'After five steps every point is back.'
          : member === 'E9'
            ? 'Every point runs along a curve and never leaves it.'
            : 'Hardly any point stays on a curve. The others leap about for ever, along a web of threads.'}
      </Readout>
    </>
  );
}
