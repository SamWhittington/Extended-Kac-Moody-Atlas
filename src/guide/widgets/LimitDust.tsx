import { useMemo, useState } from 'react';
import { Field } from '../../ui/controls/Field';
import { Segmented } from '../../ui/controls/Segmented';
import { Canvas, Controls, Goal, Range, Readout, type Point } from '../kit';

const SIZE = 520;
interface Disc {
  x: number;
  y: number;
  r: number;
}

/** The mirror image of a circle in another. */
function invert(c: Disc, m: Disc): Disc {
  const [dx, dy] = [c.x - m.x, c.y - m.y];
  const k = m.r ** 2 / (dx * dx + dy * dy - c.r * c.r);
  return { x: m.x + k * dx, y: m.y + k * dy, r: Math.abs(k) * c.r };
}

/** So many equal circles in a ring that fills the picture, and one within them if it is wanted. */
function ring(n: number, size: number, centre: boolean): Disc[] {
  const sine = Math.sin(Math.PI / n);
  const R = (SIZE / 2 - 4) / (1 + sine);
  const out = Array.from({ length: n }, (_, i) => {
    const a = (2 * Math.PI * i) / n + Math.PI / 2;
    return {
      x: SIZE / 2 + R * Math.cos(a),
      // Three of them reach less far down than up.
      y: SIZE / 2 - R * Math.sin(a) + (n === 3 ? R / 4 : 0),
      r: (R * sine * size) / 100,
    };
  });
  const middle = {
    x: SIZE / 2,
    y: SIZE / 2 + (n === 3 ? R / 4 : 0),
    r: (R * (1 - sine) * size) / 100,
  };
  return centre ? [...out, middle] : out;
}

/** Circles as mirrors: what is left when everything is reflected for ever. */
export default function LimitDust() {
  const [count, setCount] = useState(3);
  const [size, setSize] = useState(97);
  const [centre, setCentre] = useState(false);
  // The circles that have been dragged, and where to.
  const [moved, setMoved] = useState<Record<number, { x: number; y: number }>>({});
  const placed = !Object.keys(moved).length;
  const mirrors = useMemo(
    () => ring(count, size, centre).map((m, i) => ({ ...m, ...moved[i] })),
    [count, size, centre, moved],
  );
  const apart = mirrors.every((a, i) =>
    mirrors.every((b, j) => i >= j || Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - 0.01),
  );
  const touching = mirrors.some((a, i) =>
    mirrors.some((b, j) => i < j && Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 0.01),
  );
  const paint = (g: CanvasRenderingContext2D) => {
    g.fillStyle = 'rgba(90, 162, 255, 0.12)';
    g.strokeStyle = '#5aa2ff';
    for (const m of mirrors) {
      g.beginPath();
      g.arc(m.x, m.y, m.r, 0, 7);
      g.fill();
      g.stroke();
    }
    if (!apart) return;
    let budget = 60000;
    // The image of circle j in the circles of a word lies in that of the word without j.
    const visit = (c: Disc, last: number, word: number[], depth: number) => {
      if (budget-- < 0) return;
      if (c.r < 0.45 || depth > 40) {
        g.fillStyle = '#ffd772';
        g.fillRect(c.x - 0.8, c.y - 0.8, 1.6, 1.6);
        return;
      }
      if (depth > 0) {
        g.beginPath();
        g.arc(c.x, c.y, c.r, 0, 7);
        g.fillStyle = 'rgba(245, 192, 74, 0.07)';
        g.fill();
        g.lineWidth = 0.7;
        g.strokeStyle = `rgba(245, 192, 74, ${Math.max(0.15, 0.6 - 0.09 * depth)})`;
        g.stroke();
      }
      mirrors.forEach((m, j) => {
        if (j === last) return;
        const next = [...word, j];
        visit(
          word.reduceRight((d, i) => invert(d, mirrors[i]), m),
          j,
          next,
          depth + 1,
        );
      });
    };
    mirrors.forEach((m, i) => visit(m, i, [i], 0));
  };
  const [held, setHeld] = useState(-1);
  const drag = ([x, y]: Point, down: boolean) => {
    const i = down ? mirrors.findIndex((m) => Math.hypot(x - m.x, y - m.y) < m.r) : held;
    if (down) setHeld(i);
    if (i >= 0) setMoved({ ...moved, [i]: { x, y } });
  };
  const change = (act: () => void) => {
    act();
    setMoved({});
  };
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label="Circles and the points where their images gather"
        paint={paint}
        onPoint={drag}
      />
      <Controls>
        <Field label="Circles in the ring">
          <Segmented
            label="Circles in the ring"
            value={count}
            onChange={(n) => change(() => setCount(n))}
            options={[3, 4, 5, 6].map((n) => ({
              value: n,
              label: n,
              title: `${n} circles in a ring`,
            }))}
          />
        </Field>
        <Range
          label="Size"
          shown={`${size}%`}
          value={size}
          min={40}
          max={100}
          title="At 100 per cent neighbours touch"
          onChange={(s) => change(() => setSize(s))}
        />
        <Field label="In the middle">
          <Segmented
            label="In the middle"
            value={Number(centre)}
            onChange={(c) => change(() => setCentre(!!c))}
            options={[
              { value: 0, label: 'Nothing', title: 'The ring alone' },
              { value: 1, label: 'One more', title: 'A circle within the ring' },
            ]}
          />
        </Field>
      </Controls>
      <Readout>
        {!apart
          ? 'Two circles overlap. Their images overlap too, and this way of following them no longer works.'
          : size === 100 && placed
            ? centre
              ? 'The gold draws circles that touch one another, with smaller ones in every gap: a gasket.'
              : 'The circles touch in a ring, and the gold closes up to a circle through the points of contact.'
            : touching
              ? 'Some circles still touch. Where they close a ring the gold contains whole circles, and elsewhere it is dust.'
              : 'The gold dust is what stays inside for ever. It is a Cantor set: no two of its points are joined.'}
      </Readout>
      <Goal done={apart && size === 100 && centre && count === 3 && placed}>
        Make Apollonius’ gasket: three circles that touch, and one more between them.
      </Goal>
    </>
  );
}
