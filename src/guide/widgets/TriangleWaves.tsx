import { useState } from 'react';
import { calm, Canvas, Controls, Range, Readout, useFrames } from '../kit';
import { Toggle } from '../../ui/controls/Toggle';

const [W, H] = [560, 420];
/** The side of the table in the picture; its corners are (0, 0), (1, 0) and (½, √3/2). */
const SIDE = 300;
const S3 = Math.sqrt(3);

/**
 * The waves e(ax + (a + 2b)y/√3) of the weight mω₁ + nω₂ and its images under the reflections in the
 * directions of the sides, with their signs.
 */
function images(m: number, n: number): [number, number, number][] {
  const [a, b] = [(2 * m + n) / 3, (n - m) / 3];
  return [
    [a, b, 1],
    [b, -a - b, 1],
    [-a - b, a, 1],
    [a, -a - b, -1],
    [b, a, -1],
    [-a - b, b, -1],
  ];
}

/** Lamé's standing waves of the triangle with equal sides, which vanish on all its mirrors. */
export default function TriangleWaves() {
  const [m, setM] = useState(3);
  const [n, setN] = useState(1);
  const [whole, setWhole] = useState(false);
  const [time, setTime] = useState(0);
  useFrames((dt) => setTime(time + dt), !calm());
  // The frequency goes as the root of the energy, 3 for the lowest wave.
  const swing = Math.cos(1.6 * Math.sqrt((m * m + m * n + n * n) / 3) * time);
  const paint = (g: CanvasRenderingContext2D) => {
    const k = 3;
    const [w, h] = [Math.round(W / k), Math.round(H / k)];
    const image = g.createImageData(w, h);
    const waves = images(m, n);
    // The pairs (m, n) and (n, m) have one energy and two waves, the sum of sines and that of cosines.
    const wave = m > n ? Math.cos : Math.sin;
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = (i * k - (W - SIDE) / 2) / SIDE;
        const y = (H - 70 - j * k) / SIDE;
        if (!whole && !(y > 0 && y < S3 * x && y < S3 * (1 - x))) continue;
        let value = 0;
        for (const [a, b, sign] of waves)
          value += sign * wave(2 * Math.PI * (a * x + ((a + 2 * b) * y) / S3));
        const t = Math.max(-1, Math.min(1, (value * swing) / 4.6));
        const light = Math.abs(t) ** 0.8;
        const [r, e, l] = t > 0 ? [245, 192, 74] : [90, 162, 255];
        image.data.set(
          [13 + (r - 13) * light, 19 + (e - 19) * light, 30 + (l - 30) * light, 255],
          4 * (j * w + i),
        );
      }
    const small = new OffscreenCanvas(w, h);
    small.getContext('2d')!.putImageData(image, 0, 0);
    g.drawImage(small, 0, 0, W, H);
    const left = (W - SIDE) / 2;
    g.strokeStyle = '#e8ebf1';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(left, H - 70);
    g.lineTo(left + SIDE, H - 70);
    g.lineTo(left + SIDE / 2, H - 70 - (SIDE * S3) / 2);
    g.closePath();
    g.stroke();
  };
  return (
    <>
      <Canvas width={W} height={H} label="A standing wave in a triangle" paint={paint} />
      <Controls>
        <Range
          label="𝑚"
          value={m}
          min={1}
          max={9}
          title="The first number of the wave"
          onChange={setM}
        />
        <Range
          label="𝑛"
          value={n}
          min={1}
          max={9}
          title="The second number of the wave"
          onChange={setN}
        />
        <Toggle
          label="Beyond the mirrors"
          title="Continue the wave with the opposite sign behind each mirror"
          checked={whole}
          onChange={setWhole}
        />
      </Controls>
      <Readout>
        Energy: m² + mn + n² = <b>{m * m + m * n + n * n}</b>, in units where the lowest wave has 3.
      </Readout>
    </>
  );
}
