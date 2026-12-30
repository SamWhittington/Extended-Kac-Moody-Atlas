/** What the figures of the guide are made of. */
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type SVGProps,
} from 'react';
import { Field } from '../../ui/controls/Field';
import { Slider } from '../../ui/controls/Slider';
import styles from './kit.module.css';

export type Point = [number, number];

export const BLUE = '#5aa2ff';
export const CORAL = '#ff6b4a';
export const GREEN = '#34d399';
export const GOLD = '#f5c04a';
export const GREY = '#5d6678';
export const LINE = '#283246';

export const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** Figures move by themselves only for readers who have not asked for calm. */
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

const PHONE = matchMedia('(max-width: 640px)');
const onPhone = (change: () => void) => {
  PHONE.addEventListener('change', change);
  return () => PHONE.removeEventListener('change', change);
};
/** The width that a phone has for a drawing, and the size of its letters there for 13 at full size. */
const [ROOM, LETTERS] = [325, 11.7];

/**
 * A drawing in units of CSS pixels at its full width; it shrinks with the page. A phone shows its middle
 * only, `core` wide. Letters are enlarged there by the variable --zoom.
 */
export function Svg({
  width = 640,
  core = width,
  height,
  label,
  children,
  ...rest
}: { width?: number; core?: number; height: number; label: string } & SVGProps<SVGSVGElement>) {
  const phone = useSyncExternalStore(onPhone, () => PHONE.matches);
  const seen = phone ? core : width;
  const zoom = phone ? Math.max(1, (seen * LETTERS) / (13 * ROOM)) : 1;
  return (
    <svg
      className={styles.svg}
      viewBox={`${(width - seen) / 2} 0 ${seen} ${height}`}
      style={{ maxWidth: seen, '--zoom': zoom } as CSSProperties}
      role="group"
      aria-label={label}
      {...rest}
    >
      {children}
    </svg>
  );
}

const drawingOf = (el: SVGElement): SVGSVGElement =>
  el instanceof SVGSVGElement ? el : el.ownerSVGElement!;

/** Where a pointer is in the units of the drawing that it is over. */
export function pointIn(e: MouseEvent<SVGElement>): Point {
  const svg = drawingOf(e.currentTarget);
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
  return [p.x, p.y];
}

/** The directions of the arrow keys, y downwards. */
export const ARROWS: Record<string, Point> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The point, or the nearest one to it at which a handle can still be seen. */
function within(svg: SVGSVGElement, [x, y]: Point): Point {
  const { x: left, y: top, width, height } = svg.viewBox.baseVal;
  const clamp = (v: number, low: number, size: number) =>
    Math.max(low + 9, Math.min(low + size - 9, v));
  return [clamp(x, left, width), clamp(y, top, height)];
}

/** A point to drag, or to move with the arrow keys. */
export function Handle({
  at,
  onMove,
  label,
  colour = BLUE,
  step = 8,
}: {
  at: Point;
  onMove: (p: Point) => void;
  label: string;
  colour?: string;
  step?: number;
}) {
  const move = (e: PointerEvent<SVGGElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      onMove(within(drawingOf(e.currentTarget), pointIn(e)));
  };
  const nudge = (e: KeyboardEvent<SVGGElement>) => {
    const by = ARROWS[e.key];
    if (!by) return;
    e.preventDefault();
    onMove(within(drawingOf(e.currentTarget), [at[0] + step * by[0], at[1] + step * by[1]]));
  };
  return (
    <g
      className={styles.handle}
      transform={`translate(${at[0]} ${at[1]})`}
      tabIndex={0}
      role="button"
      aria-label={`${label}: drag, or use the arrow keys`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.focus({ focusVisible: false } as FocusOptions);
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={move}
      onKeyDown={nudge}
    >
      <circle r={16} fill={colour} fillOpacity={0.16} stroke={colour} strokeOpacity={0.35} />
      <circle r={7} fill={colour} />
    </g>
  );
}

/** What makes a shape of a drawing a button. */
export const press = (label: string, act: () => void) => ({
  className: styles.press,
  role: 'button',
  tabIndex: 0,
  'aria-label': label,
  onClick: act,
  onKeyDown: (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    act();
  },
});

export function Arrow({ from, to, colour }: { from: Point; to: Point; colour: string }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const length = Math.hypot(dx, dy);
  if (length < 1) return null;
  const [ux, uy] = [dx / length, dy / length];
  const head = Math.min(11, length / 2);
  const base: Point = [to[0] - head * ux, to[1] - head * uy];
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={base[0]} y2={base[1]} stroke={colour} strokeWidth={2.5} />
      <path
        d={`M${to[0]} ${to[1]}L${base[0] - 0.45 * head * uy} ${base[1] + 0.45 * head * ux}L${base[0] + 0.45 * head * uy} ${base[1] - 0.45 * head * ux}Z`}
        fill={colour}
      />
    </g>
  );
}

/** A picture in CSS pixels at its full width, painted afresh whenever its figure renders. */
export function Canvas({
  width = 640,
  height,
  label,
  paint,
  onPoint,
}: {
  width?: number;
  height: number;
  label: string;
  paint: (g: CanvasRenderingContext2D) => void;
  /** Told of presses and drags, with whether the pointer has just gone down. */
  onPoint?: (p: Point, down: boolean) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const ratio = Math.min(window.devicePixelRatio, 2);
    // Setting the size also clears the picture.
    el.width = width * ratio;
    el.height = height * ratio;
    const g = el.getContext('2d')!;
    g.scale(ratio, ratio);
    paint(g);
  });
  const report = (e: PointerEvent<HTMLCanvasElement>, down: boolean) => {
    const box = e.currentTarget.getBoundingClientRect();
    onPoint?.(
      [((e.clientX - box.left) / box.width) * width, ((e.clientY - box.top) / box.height) * height],
      down,
    );
  };
  return (
    <canvas
      ref={ref}
      className={styles.canvas}
      style={{
        maxWidth: width,
        aspectRatio: `${width} / ${height}`,
        ...(onPoint && { cursor: 'crosshair', touchAction: 'none' }),
      }}
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        if (!onPoint) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        report(e, true);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) report(e, false);
      }}
    />
  );
}

/** Calls `step` with the seconds since the last frame while `running` and the page is seen. */
export function useFrames(step: (seconds: number) => void, running: boolean) {
  const latest = useRef(step);
  useEffect(() => {
    latest.current = step;
  });
  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function next(now) {
      latest.current(Math.min((now - last) / 1000, 0.05));
      last = now;
      frame = requestAnimationFrame(next);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
}

export const Controls = ({ children }: { children: ReactNode }) => (
  <div className={styles.controls}>{children}</div>
);

export const Readout = ({ children }: { children: ReactNode }) => (
  <p className={styles.readout} role="status">
    {children}
  </p>
);

export const Split = ({ children }: { children: ReactNode }) => (
  <div className={styles.split}>{children}</div>
);

/** Something to achieve in a figure, ticked off when it is. */
export const Goal = ({ done, children }: { done: boolean; children: ReactNode }) => (
  <p className={styles.goal} data-done={done} role="status">
    <span>{children}</span>
  </p>
);

/** A slider under its name and value. */
export function Range({
  label,
  shown,
  ...rest
}: {
  label: string;
  /** The value as it is written; the number itself if left out. */
  shown?: ReactNode;
  value: number;
  min: number;
  max: number;
  step?: number;
  title: string;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={label} value={shown ?? rest.value}>
      <Slider label={label} {...rest} />
    </Field>
  );
}

/** What the colours of a figure stand for. */
export const Legend = ({ items }: { items: [colour: string, text: string][] }) => (
  <ul className={styles.legend}>
    {items.map(([colour, text]) => (
      <li key={text}>
        <i style={{ background: colour }} />
        {text}
      </li>
    ))}
  </ul>
);
