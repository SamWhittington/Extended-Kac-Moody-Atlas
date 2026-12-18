import { BufferGeometry, Color, Mesh, Points, ShaderMaterial, type Scene } from 'three';
import type { CoxeterAxis } from '../../engine/api';
import { dots, edgeMaterial, klein, pointMaterial, ribbons, type Uniforms } from './primitives';

/** Pieces of a chord across the disk. */
const CHORD = 96;
const WHITE = [0.96, 0.97, 1];
/** The Coxeter orbit runs from teal (k < 0) to gold (k > 0), the direction w moves. */
const [FROM, TO] = [new Color('#2bb3c0'), new Color('#f2c94c')];

/**
 * The axis of the Coxeter element over the disk (Sect. 6.5 of the paper): the geodesic between
 * its ends, the mirrors of the Coxeter orbit w^k β, and the points where they cross the axis,
 * log λ apart. The attracting end is filled, the repelling one a ring. Rings mark the roots of
 * the orbit in the reflection graph, as the circled points of Fig. 2a.
 */
export class AxisOverlay {
  private readonly axis: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly mirrors: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly points: Points<BufferGeometry, ShaderMaterial>;

  constructor(scene: Scene, uniforms: Uniforms) {
    this.mirrors = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 0.9));
    this.axis = new Mesh(new BufferGeometry(), edgeMaterial(uniforms, 1.3));
    this.points = new Points(new BufferGeometry(), pointMaterial(uniforms));
    [this.mirrors, this.axis, this.points].forEach((o, k) => {
      o.renderOrder = 10 + k;
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    });
  }

  show(axis: CoxeterAxis | null, rings: number[][]): void {
    for (const o of [this.mirrors, this.axis, this.points]) {
      o.geometry.dispose();
      o.visible = axis !== null;
    }
    if (!axis) return;
    const [plus, minus] = [0, 1].map((i) =>
      klein(Array.from(axis.ends.subarray(3 * i, 3 * i + 3)), false)!,
    );
    const last = Math.max(1, ...Array.from(axis.k, Math.abs));
    const tone = (k: number) => {
      const c = FROM.clone().lerp(TO, (k + last) / (2 * last));
      return [c.r, c.g, c.b];
    };
    this.axis.geometry = ribbons([[minus, plus]], () => [...WHITE, 0.95], CHORD);
    const chords = Array.from(axis.k, (k, i) => ({
      k,
      ends: chord(Array.from(axis.mirrors.subarray(3 * i, 3 * i + 3))),
    })).filter((c) => c.ends !== null);
    this.mirrors.geometry = ribbons(
      chords.map((c) => c.ends!),
      (i) => [...tone(chords[i].k), 0.9],
      CHORD,
    );
    const crossings = Array.from(axis.k, (k, i) => ({
      at: Array.from(axis.crossings.subarray(3 * i, 3 * i + 3)),
      size: k === 0 ? 9 : 7,
      tint: tone(k),
    })).filter((p) => !Number.isNaN(p.at[0]));
    this.points.geometry = dots([
      ...crossings,
      { at: plus, size: 13, tint: WHITE },
      { at: minus, size: 13, tint: WHITE, ring: true },
      ...rings.map((at) => ({ at, size: 22, tint: tone(last), ring: true })),
    ]);
  }

  dispose(): void {
    for (const o of [this.mirrors, this.axis, this.points]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

/** The ends on the circle at infinity of the line cov · x = 0, in the Klein model; null if it misses the disk. */
function chord([c0, c1, c2]: number[]): number[][] | null {
  const n2 = c1 * c1 + c2 * c2;
  const [u, v] = [(-c0 * c1) / n2, (-c0 * c2) / n2];
  const h2 = 1 - u * u - v * v;
  if (h2 <= 0) return null;
  const h = Math.sqrt(h2 / n2);
  return [
    [1, u - h * c2, v + h * c1],
    [1, u + h * c2, v - h * c1],
  ];
}
