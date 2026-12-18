import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { SpectrumMember } from '../../engine/api';
import { int } from '../format';
import styles from './SpectrumView.module.css';

/** Eigenvalues of modulus 1 in blue, the others in coral, as in the paper's figures. */
const ON = '#5aa2ff';
const OFF = '#f2805a';
const PAD = 28;
/** Room on the left of the tower chart for the value of λ_1. */
const LEFT = 64;

/** The size of an element, following it as it resizes. */
function useSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ width: entry.contentRect.width, height: entry.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}

const onCircle = (re: number, im: number) => Math.abs(Math.hypot(re, im) - 1) < 1e-6;

/**
 * The eigenvalues of the Coxeter elements in the complex plane (Figs. spectra and sweep-flow):
 * the unit circle, the current member's eigenvalues, the earlier members of the tower faintly
 * (light to dark with n), and the limit λ∞ dashed on the real axis.
 */
export function ComplexPlane({
  members,
  current,
  limit,
}: {
  members: SpectrumMember[];
  current: SpectrumMember;
  limit: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const right = Math.max(1, current.radius, Number.isFinite(limit) ? limit : 1) + 0.35;
  const left = -1.35;
  const scale = Math.min((width - 2 * PAD) / (right - left), (height - 2 * PAD) / 2.7);
  const x = (re: number) =>
    PAD + (re - left) * scale + (width - 2 * PAD - (right - left) * scale) / 2;
  const y = (im: number) => height / 2 - im * scale;
  const dots = (m: SpectrumMember, size: number, opacity: number) =>
    Array.from({ length: m.eigenvalues.length / 2 }, (_, i) => {
      const [re, im] = [m.eigenvalues[2 * i], m.eigenvalues[2 * i + 1]];
      return (
        <circle
          key={`${m.n}-${i}`}
          cx={x(re)}
          cy={y(im)}
          r={size}
          fill={onCircle(re, im) ? ON : OFF}
          opacity={opacity}
        />
      );
    });
  const tower = members.filter((m) => m.n >= 1 && m.n !== current.n);
  return (
    <div ref={ref} className={styles.plane}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label="Eigenvalues of the Coxeter element"
        >
          <line x1={x(left)} x2={x(right)} y1={y(0)} y2={y(0)} className={styles.axis} />
          <line x1={x(0)} x2={x(0)} y1={y(1.3)} y2={y(-1.3)} className={styles.axis} />
          <circle cx={x(0)} cy={y(0)} r={scale} className={styles.circle} />
          {Number.isFinite(limit) && (
            <g>
              <line x1={x(limit)} x2={x(limit)} y1={y(0.5)} y2={y(-0.5)} className={styles.limit} />
              <text x={x(limit)} y={y(0.5) - 6} className={styles.label} textAnchor="middle">
                λ∞
              </text>
            </g>
          )}
          {tower.map((m) => dots(m, 2.2, 0.15 + (0.45 * m.n) / Math.max(...tower.map((t) => t.n))))}
          {dots(current, 4, 1)}
          {current.radius > 1 + 1e-9 && (
            <g className={styles.label}>
              <text x={x(current.radius)} y={y(0) + 18} textAnchor="middle">
                λ
              </text>
              <text x={x(1 / current.radius)} y={y(0) + 18} textAnchor="middle">
                1/λ
              </text>
            </g>
          )}
        </svg>
      )}
    </div>
  );
}

/** λ_n against n along the tower, rising to the dashed limit λ∞ (Fig. limits). */
export function TowerChart({
  members,
  current,
  limit,
}: {
  members: SpectrumMember[];
  current: number;
  limit: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { width, height } = useSize(ref);
  const points = members.filter((m) => m.n >= 1);
  if (!points.length) return <div ref={ref} className={styles.tower} />;
  const top = Math.max(Number.isFinite(limit) ? limit : 0, ...points.map((m) => m.radius));
  const bottom = Math.min(...points.map((m) => m.radius));
  const span = Math.max(top - bottom, 1e-3);
  const [lo, hi] = [bottom - 0.12 * span, top + 0.12 * span];
  const last = points.at(-1)!.n;
  const x = (n: number) => LEFT + ((n - 1) / Math.max(1, last - 1)) * (width - PAD - LEFT);
  const y = (v: number) => height - PAD + 4 - ((v - lo) / (hi - lo)) * (height - 2 * PAD);
  return (
    <div ref={ref} className={styles.tower}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Spectral radius along the tower">
          {Number.isFinite(limit) && (
            <g>
              <line x1={x(1)} x2={x(last)} y1={y(limit)} y2={y(limit)} className={styles.limit} />
              <text x={x(last)} y={y(limit) - 6} className={styles.label} textAnchor="end">
                λ∞ = {limit.toFixed(6)}
              </text>
            </g>
          )}
          <polyline
            points={points.map((m) => `${x(m.n)},${y(m.radius)}`).join(' ')}
            className={styles.curve}
          />
          {points.map((m) => (
            <circle
              key={m.n}
              cx={x(m.n)}
              cy={y(m.radius)}
              r={m.n === current ? 4.5 : 2.6}
              className={m.n === current ? styles.current : styles.point}
            />
          ))}
          {points
            .filter((m) => m.n === 1 || m.n === last || m.n % 5 === 0)
            .map((m) => (
              <text key={m.n} x={x(m.n)} y={height - 8} className={styles.tick} textAnchor="middle">
                {int(m.n)}
              </text>
            ))}
          <text x={8} y={y(points[0].radius) + 4} className={styles.tick}>
            {points[0].radius.toFixed(3)}
          </text>
          <text x={width - 8} y={height - 8} className={styles.tick} textAnchor="end">
            n
          </text>
        </svg>
      )}
    </div>
  );
}
