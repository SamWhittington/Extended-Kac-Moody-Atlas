import { useMemo, useState } from 'react';
import { Segmented } from '../../ui/controls/Segmented';
import { apply, form, type Vec } from '../../math/forms';
import { BLUE, Controls, GOLD, Handle, LINE, Readout, Svg, type Point } from '../kit';
import { geodesic, kaleidoscope, lift, tiles } from '../maths/kaleidoscope';

const R = 200;
const O: Point = [320, 212];
const ETA = [-1, 1, 1];
type Model = 'poincare' | 'klein';

/** Triangles of one size, to show how the maps shrink them. */
const TILES = kaleidoscope([2, 4, 5]);
const GROUND: Vec[][] = tiles(TILES, 1100, ([t]) => t < 40)
  .filter(({ length }) => length % 2)
  .map(({ matrix }) => TILES.corners.map((c) => apply(matrix, c)));

const placeIn =
  (model: Model) =>
  ([t, x, y]: Vec): Point => {
    const d = model === 'klein' ? t : t + Math.sqrt(t * t - x * x - y * y);
    return [O[0] + (R * x) / d, O[1] - (R * y) / d];
  };

/** The outline of a polygon with these corners, whose sides are straight lines of the plane. */
const polygon = (model: Model, corners: Vec[]): Point[] =>
  corners.flatMap((a, k) => {
    const b = corners[(k + 1) % corners.length];
    return model === 'klein'
      ? [placeIn(model)(b)]
      : geodesic('hyperbolic', a, b).map(([x, y]): Point => [O[0] + R * x, O[1] - R * y]);
  });

/** A triangle of the hyperbolic plane, in the disk of Poincaré or of Klein. */
export default function HyperbolicTriangle() {
  const [model, setModel] = useState<Model>('poincare');
  const [corners, setCorners] = useState<Vec[]>(
    (
      [
        [-0.55, -0.4],
        [0.6, -0.35],
        [0.05, 0.66],
      ] as Point[]
    ).map((p) => lift('hyperbolic', p)!),
  );
  const show = placeIn(model);
  const move = (k: number) => (p: Point) => {
    let z: Point = [(p[0] - O[0]) / R, (O[1] - p[1]) / R];
    const r = Math.hypot(...z);
    // The same distance from the centre in both disks.
    const most = model === 'klein' ? 1.92 / (1 + 0.96 ** 2) : 0.96;
    if (r > most) z = [(most * z[0]) / r, (most * z[1]) / r];
    // A point of Klein's disk stands at half the distance in Poincaré's.
    const inner = 1 / (1 + Math.sqrt(1 - z[0] ** 2 - z[1] ** 2));
    const q: Point = model === 'klein' ? [inner * z[0], inner * z[1]] : z;
    setCorners(corners.map((c, i) => (i === k ? lift('hyperbolic', q)! : c)));
  };
  const outline = polygon(model, corners);
  const ground = useMemo(
    () => GROUND.map((t) => `M${polygon(model, t).join('L')}Z`).join(''),
    [model],
  );
  const middle = corners.map(show).reduce((s, p) => [s[0] + p[0] / 3, s[1] + p[1] / 3], [0, 0]);
  const angles = corners.map((c, k) => angle(c, corners[(k + 1) % 3], corners[(k + 2) % 3]));
  const sum = angles.reduce((s, a) => s + a, 0);
  const degrees = (a: number) => `${((180 * a) / Math.PI).toFixed(0)}°`;
  return (
    <>
      <Svg height={425} core={440} label="A triangle in the hyperbolic plane">
        <circle cx={O[0]} cy={O[1]} r={R} fill="#0d131e" stroke={LINE} strokeWidth={2} />
        <path d={ground} fill="#5aa2ff" fillOpacity={0.07} />
        <path
          d={`M${outline.join('L')}Z`}
          fill={BLUE}
          fillOpacity={0.18}
          stroke={BLUE}
          strokeWidth={2.5}
          strokeLinejoin="round"
        />
        {corners.map((c, k) => {
          const [x, y] = show(c);
          // The angle is written outside the triangle, but for a corner at the rim.
          const outside = Math.hypot(x - O[0], y - O[1]) < 0.84 * R ? 30 : -44;
          const away = outside / (Math.hypot(x - middle[0], y - middle[1]) || 1);
          return (
            <g key={k}>
              <Handle at={[x, y]} onMove={move(k)} label={`Corner ${k + 1}`} colour={GOLD} />
              <text
                x={x + away * (x - middle[0])}
                y={y + away * (y - middle[1]) + 5}
                textAnchor="middle"
              >
                {degrees(angles[k])}
              </text>
            </g>
          );
        })}
      </Svg>
      <Controls>
        <Segmented
          label="Model"
          value={model}
          onChange={setModel}
          options={[
            {
              value: 'poincare',
              label: 'Poincaré',
              title: 'Angles are true, and straight lines look like arcs',
            },
            {
              value: 'klein',
              label: 'Klein',
              title: 'Straight lines look straight, and angles are wrong to the eye',
            },
          ]}
        />
      </Controls>
      <Readout>
        The angles add up to <b>{degrees(sum)}</b>. The area is 180° less that, in radians: π −{' '}
        {sum.toFixed(3)} = <b>{(Math.PI - sum).toFixed(3)}</b>, and it never reaches π.
      </Readout>
    </>
  );
}

/** The angle at a between the lines to b and c. */
function angle(a: Vec, b: Vec, c: Vec): number {
  const [u, v] = [b, c].map((p) => {
    const along = form(ETA, a, p);
    const t = p.map((x, i) => x + along * a[i]);
    const length = Math.sqrt(form(ETA, t, t));
    return t.map((x) => x / length);
  });
  return Math.acos(Math.max(-1, Math.min(1, form(ETA, u, v))));
}
