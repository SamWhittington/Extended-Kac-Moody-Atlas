import { useState } from 'react';
import { BLUE, Canvas, Controls, CORAL, GREY, Range, Readout, Svg, type Point } from '../kit';

const [W, H] = [600, 300];
/** Units of time across half the picture. */
const HALF = 5;
const UNIT = W / (2 * HALF);

/** e^u = c²/cosh²(ct), the solution of u″ = −2eᵘ, at the time t = x + iy. */
function wall(c: number, x: number, y: number): { size: number; phase: number } {
  const [a, b] = [Math.cosh(c * x) * Math.cos(c * y), Math.sinh(c * x) * Math.sin(c * y)];
  return { size: (c * c) / (a * a + b * b), phase: -2 * Math.atan2(b, a) };
}

/** The Toda chain of A₁ in the plane of complex times. */
export default function TimePlane() {
  const [speed, setSpeed] = useState(100);
  const [t, setT] = useState<Point>([1.2, 0.8]);
  const c = speed / 100;
  const paint = (g: CanvasRenderingContext2D) => {
    const k = 2;
    const [w, h] = [W / k, H / k];
    const image = g.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const { size, phase } = wall(c, (i * k - W / 2) / UNIT, (H / 2 - j * k) / UNIT);
        const level = Math.log(size) / Math.log(4);
        const band = 0.86 + 0.14 * (level - Math.floor(level));
        const white = Math.min(1, size / 260);
        const dark = 0.24 + 0.38 * (1 + Math.cos(phase)) * 0.8;
        const light = Math.min(1, dark * band * (0.45 + 0.55 / (1 + Math.exp(-level - 1))));
        image.data.set(
          [40, 105, 200].map((x) => 255 * white + (1 - white) * (x * light * 1.25)),
          4 * (j * w + i),
        );
        image.data[4 * (j * w + i) + 3] = 255;
      }
    const small = new OffscreenCanvas(w, h);
    small.getContext('2d')!.putImageData(image, 0, 0);
    g.drawImage(small, 0, 0, W, H);
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, H / 2);
    g.lineTo(W, H / 2);
    g.stroke();
    g.beginPath();
    g.arc(W / 2 + UNIT * t[0], H / 2 - UNIT * t[1], 7, 0, 7);
    g.fillStyle = '#ff6b4a';
    g.fill();
    g.stroke();
  };
  const here = wall(c, ...t);
  const graph = Array.from({ length: 201 }, (_, i) => {
    const x = ((i - 100) / 100) * HALF;
    return [W / 2 + UNIT * x, 78 - 66 * Math.min(1, wall(c, x, 0).size / 2.3)];
  });
  return (
    <>
      <Canvas
        width={W}
        height={H}
        label="The plane of complex times"
        paint={paint}
        onPoint={([x, y]) => setT([(x - W / 2) / UNIT, (H / 2 - y) / UNIT])}
      />
      <Svg width={W} height={96} label="The wall along real time">
        <path d={`M0 78H${W}`} stroke={GREY} />
        <path d={`M${graph.join('L')}`} fill="none" stroke={BLUE} strokeWidth={2.5} />
        <circle cx={W / 2 + UNIT * t[0]} cy={78} r={5} fill={CORAL} />
        <text x={W / 2} y={94} textAnchor="middle" style={{ fill: '#8f98ab', fontSize: 11.5 }}>
          along the white line: one bounce off the soft wall
        </text>
      </Svg>
      <Controls>
        <Range
          label="Speed far from the wall"
          shown={c.toFixed(2)}
          value={speed}
          min={50}
          max={150}
          title="The faster the ball, the nearer the poles stand to real time"
          onChange={setSpeed}
        />
      </Controls>
      <Readout>
        At t = {t[0].toFixed(2)} {t[1] < 0 ? '−' : '+'} {Math.abs(t[1]).toFixed(2)}i the exponential
        has the size <b>{here.size > 1e4 ? 'beyond 10 000' : here.size.toFixed(3)}</b>. The nearest
        pole is at i × π/2c = <b>{(Math.PI / 2 / c).toFixed(3)}i</b>.
      </Readout>
    </>
  );
}
