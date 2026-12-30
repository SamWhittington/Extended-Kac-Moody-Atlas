import type { Geometry } from '../../engine/api';
import { apply, type Mat, type Vec } from '../../math/forms';
import { geodesic, project, type Kaleidoscope } from './kaleidoscope';

/** Pictures of kaleidoscopes on a canvas, whose unit is the radius of the disk or the globe. */

/** Scale a square canvas to the picture, y upwards, with its ground. */
export function frameOf(g: CanvasRenderingContext2D, geometry: Geometry, size: number): void {
  g.translate(size / 2, size / 2);
  g.scale(size / 2.04, -size / 2.04);
  g.lineWidth = 0.004;
  g.lineJoin = 'round';
  if (geometry === 'euclidean') return;
  g.beginPath();
  g.arc(0, 0, 1, 0, 7);
  g.fillStyle = '#0d131e';
  g.fill();
  g.strokeStyle = '#283246';
  g.stroke();
}

/** Whether a tile about this point shows: in the square, or not too near the rim to be seen. */
export function inFrame(geometry: Geometry, at: Vec): boolean {
  if (geometry === 'spherical') return true;
  const [x, y] = project(geometry, at);
  return geometry === 'euclidean'
    ? Math.max(Math.abs(x), Math.abs(y)) < 1.5
    : Math.hypot(x, y) < 0.992;
}

/** The part of a polygon, or of an open path, on the side of the globe that is seen. */
function inFront(geometry: Geometry, corners: Vec[], closed: boolean): Vec[] {
  if (geometry !== 'spherical') return corners;
  return corners.flatMap((a, i) => {
    const b = corners[(i + 1) % corners.length];
    const crosses = a[0] < 0 !== b[0] < 0 && (closed || i + 1 < corners.length);
    const rim = a.map((x, k) => (x * b[0] - b[k] * a[0]) / (b[0] - a[0]));
    return [...(a[0] < 0 ? [] : [a]), ...(crosses ? [rim] : [])];
  });
}

/** Add a polygon with these corners to the path. */
export function outline(g: CanvasRenderingContext2D, geometry: Geometry, corners: Vec[]): void {
  const seen = inFront(geometry, corners, true);
  if (!seen.length) return;
  g.moveTo(...project(geometry, seen[0]));
  seen.forEach((c, i) =>
    geodesic(geometry, c, seen[(i + 1) % seen.length]).forEach((p) => g.lineTo(...p)),
  );
  g.closePath();
}

/** Fill the image of the chamber under an element of the group. */
export function fillTile(g: CanvasRenderingContext2D, k: Kaleidoscope, matrix: Mat): void {
  g.beginPath();
  outline(
    g,
    k.geometry,
    k.corners.map((c) => apply(matrix, c)),
  );
  g.fill();
}

/** Draw the shortest line between two points of the model. */
export function strokeLine(g: CanvasRenderingContext2D, geometry: Geometry, a: Vec, b: Vec): void {
  const [from, to] = inFront(geometry, [a, b], false);
  if (!to) return;
  g.beginPath();
  g.moveTo(...project(geometry, from));
  geodesic(geometry, from, to).forEach((p) => g.lineTo(...p));
  g.stroke();
}
