import { useState } from 'react';
import { Buttons } from '../../ui/controls/Buttons';
import {
  BLUE,
  Canvas,
  Controls,
  CORAL,
  gcd,
  GOLD,
  GREEN,
  Range,
  Readout,
  type Point,
} from '../kit';

const SIZE = 520;
const COLOURS = [GOLD, CORAL, GREEN, BLUE, '#d78bff'];
/** Something to look at before the reader has drawn. */
const FIRST: Point[][] = [
  [
    [62, 0],
    [88, 40],
    [118, 30],
    [152, 0],
  ],
  [
    [70, 70],
    [120, 74],
    [146, 104],
    [140, 140],
  ],
  [
    [212, 0],
    [190, 44],
    [204, 82],
    [178, 112],
    [172, 172],
  ],
  [
    [34, 0],
    [44, 15],
    [27, 27],
  ],
  [
    [168, 40],
    [182, 54],
    [168, 68],
    [154, 54],
    [168, 40],
  ],
];

/** A stroke as a smooth curve, through the middles of its pieces. */
function trace(g: CanvasRenderingContext2D, stroke: Point[]) {
  const [first, ...rest] = stroke;
  g.beginPath();
  g.moveTo(first[0], -first[1]);
  rest.slice(0, -1).forEach(([x, y], i) => {
    const last = i === rest.length - 2;
    const [u, v] = rest[i + 1];
    g.quadraticCurveTo(x, -y, last ? u : (x + u) / 2, last ? -v : -(y + v) / 2);
  });
  if (rest.length === 1) g.lineTo(rest[0][0], -rest[0][1]);
  g.stroke();
}

/** The images of a drawing in two mirrors: as many as the angle between them allows. */
export default function Kaleidoscope() {
  const [angle, setAngle] = useState(45);
  const [strokes, setStrokes] = useState(FIRST);
  // Two mirrors make a rotation by twice their angle; it closes when that is a share of 360°.
  const turns = 180 / gcd(180, angle);
  const clean = 180 % angle === 0;
  const paint = (g: CanvasRenderingContext2D) => {
    const t = (angle * Math.PI) / 180;
    g.translate(SIZE / 2, SIZE / 2);
    g.fillStyle = 'rgba(90, 162, 255, 0.13)';
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, SIZE / 2 - 6, -t, 0);
    g.fill();
    g.lineCap = g.lineJoin = 'round';
    for (let k = 0; k < turns; k++) {
      for (const side of [1, -1]) {
        g.save();
        g.rotate(-2 * k * t);
        g.scale(1, side);
        // Only what stands between the mirrors is seen in them.
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, SIZE / 2 - 6, -t, 0);
        g.clip();
        g.globalAlpha = k === 0 && side === 1 ? 1 : clean ? 0.8 : 0.4;
        strokes.forEach((s, i) => {
          g.strokeStyle = COLOURS[i % COLOURS.length];
          g.lineWidth = 4.5;
          trace(g, s);
        });
        g.restore();
      }
    }
    g.strokeStyle = '#e8ebf1';
    g.lineWidth = 2.5;
    for (const a of [0, -t]) {
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo((SIZE / 2 - 6) * Math.cos(a), (SIZE / 2 - 6) * Math.sin(a));
      g.stroke();
    }
  };
  const draw = ([x, y]: Point, down: boolean) => {
    const p: Point = [x - SIZE / 2, SIZE / 2 - y];
    setStrokes(down ? [...strokes, [p, p]] : [...strokes.slice(0, -1), [...strokes.at(-1)!, p]]);
  };
  return (
    <>
      <Canvas
        width={SIZE}
        height={SIZE}
        label="A kaleidoscope to draw in"
        paint={paint}
        onPoint={draw}
      />
      <Controls>
        <Range
          label="Angle between the mirrors"
          shown={`${angle}°`}
          value={angle}
          min={15}
          max={90}
          title="The two white mirrors meet at this angle"
          onChange={setAngle}
        />
        <Buttons
          actions={[
            { label: 'Clear', title: 'Wipe the drawing away', onClick: () => setStrokes([]) },
          ]}
        />
      </Controls>
      <Readout>
        {clean ? (
          <>
            The angle is 180° / {180 / angle}. The images fit together: <b>{360 / angle}</b> copies
            and no more.
          </>
        ) : (
          <>
            180 is not a multiple of {angle}. The images fall across one another, <b>{2 * turns}</b>{' '}
            of them before the first comes round again.
          </>
        )}
      </Readout>
    </>
  );
}
