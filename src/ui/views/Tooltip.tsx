import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { panelInset } from '../../theme';
import styles from './views.module.css';

/** The distance from the place in question, and the least from the edge of the picture (CSS pixels). */
const APART = 14;
const EDGE = 8;

/** What is said of a place in the picture, beside it on the side where there is room. */
export function Tooltip({
  at,
  className = '',
  children,
}: {
  at: { x: number; y: number };
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const { clientWidth: width, clientHeight: height } = el.offsetParent!;
    el.style.left = `${beside(at.x, el.offsetWidth, width - panelInset(width))}px`;
    el.style.top = `${beside(at.y, el.offsetHeight, height)}px`;
  });
  return (
    <div ref={box} className={`${styles.tooltip} ${className}`}>
      {children}
    </div>
  );
}

/** Where a box begins: after the place, or before it where it would not fit into the room. */
const beside = (place: number, size: number, room: number) =>
  place + APART + size + EDGE <= room ? place + APART : Math.max(EDGE, place - APART - size);
