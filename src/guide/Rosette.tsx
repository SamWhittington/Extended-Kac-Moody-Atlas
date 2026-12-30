import { useEffect, useRef } from 'react';
import { useEngine } from '../ui/engine';
import styles from './Home.module.css';

const SIZE = 460;
const E8 = { family: 'E', rank: 8, ext: null } as const;
const PICTURE = {
  depth: 99,
  signed: true,
  prune: false,
  layout: 'coxeter',
  plane: 0,
  edges: 'nearest',
} as const;

/** The roots of E₈ in the Coxeter plane, of which a share is lit, the inner rings first. */
export function Rosette({ share }: { share: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { data } = useEngine('scene', 'rootScene', [E8, PICTURE]);
  useEffect(() => {
    if (!data) return;
    const ratio = window.devicePixelRatio;
    const el = canvas.current!;
    el.width = el.height = SIZE * ratio;
    const g = el.getContext('2d')!;
    const scale = (SIZE * ratio) / 2.1;
    g.translate(el.width / 2, el.height / 2);
    const at = (i: number) => [data.positions[3 * i] * scale, data.positions[3 * i + 1] * scale];
    g.strokeStyle = 'rgba(90, 162, 255, 0.17)';
    g.lineWidth = ratio / 2;
    g.beginPath();
    for (let e = 0; e < data.edges.length; e += 2) {
      const [[a, b], [c, d]] = [at(data.edges[e]), at(data.edges[e + 1])];
      g.moveTo(a, b);
      g.lineTo(c, d);
    }
    g.stroke();
    const order = Array.from({ length: data.count }, (_, i) => i).sort(
      (i, j) => Math.hypot(...at(i)) - Math.hypot(...at(j)),
    );
    const lit = Math.round(share * data.count);
    order.forEach((i, k) => {
      const [x, y] = at(i);
      g.beginPath();
      g.arc(x, y, (k < lit ? 3.6 : 2.4) * ratio, 0, 2 * Math.PI);
      g.fillStyle = k < lit ? '#f5c04a' : '#5aa2ff';
      g.shadowColor = '#f5c04a';
      g.shadowBlur = k < lit ? 9 * ratio : 0;
      g.fill();
    });
  }, [data, share]);
  return (
    <figure className={styles.rosette}>
      <canvas
        ref={canvas}
        style={{ width: SIZE, height: SIZE }}
        role="img"
        aria-label="The 240 roots of E₈ in the Coxeter plane"
      />
      <figcaption>
        {data ? `${Math.round(share * data.count)} of ${data.count} roots lit` : ' '}
      </figcaption>
    </figure>
  );
}
