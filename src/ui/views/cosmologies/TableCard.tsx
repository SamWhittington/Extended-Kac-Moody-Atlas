import { useEffect, useMemo, useRef, type RefObject } from 'react';
import type { Cosmologies, Cosmology } from '../../../engine/api';
import {
  ballAt,
  mirrorCircles,
  tablePath,
  trajectoryPath,
  wallPath,
} from '../../../render/cosmologies/table';
import views from '../views.module.css';
import styles from './cosmologies.module.css';

/** The billiard in the disk. `tickRef.current` is given the time on the knot in every frame. */
export function TableCard({
  data,
  knot,
  colour,
  tickRef,
}: {
  data: Cosmologies;
  knot: Cosmology;
  colour: string;
  tickRef: RefObject<(time: number) => void>;
}) {
  const ball = useRef<SVGCircleElement>(null);
  const walls = useRef<(SVGPathElement | null)[]>([]);
  const still = useMemo(
    () => ({
      mirrors: mirrorCircles(data.mirrors),
      table: tablePath(data.chamber),
      walls: [0, 1, 2].map((k) => wallPath(data.chamber, k)),
    }),
    [data],
  );
  const trajectory = useMemo(() => trajectoryPath(knot), [knot]);
  // The picture calls this between renderings, and moves the ball without one.
  useEffect(() => {
    tickRef.current = (time) => {
      const { at, lit } = ballAt(knot, time);
      ball.current?.setAttribute('transform', `translate(${at.join()})`);
      lit.forEach((x, k) => walls.current[k]?.setAttribute('opacity', x.toFixed(3)));
    };
    tickRef.current(0);
  }, [tickRef, knot]);
  return (
    <figure className={`${views.card} ${styles.card}`}>
      <svg viewBox="-0.5 -1.02 1 1.3" role="img" aria-label="The ball in the triangle">
        <clipPath id="cosmology-disk">
          <circle r={1} />
        </clipPath>
        <circle r={1} className={styles.disk} />
        <g clipPath="url(#cosmology-disk)" className={styles.mirrors}>
          {still.mirrors.map((c, k) => (
            <circle key={k} {...c} />
          ))}
        </g>
        <path d={still.table} className={styles.table} />
        <path d={trajectory} className={styles.trajectory} stroke={colour} />
        {still.walls.map((d, k) => (
          <path key={k} d={d} ref={(el) => void (walls.current[k] = el)} className={styles.wall} />
        ))}
        <circle ref={ball} r={0.034} className={styles.ball} />
      </svg>
    </figure>
  );
}
