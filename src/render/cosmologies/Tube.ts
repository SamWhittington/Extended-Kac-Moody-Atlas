import {
  Color,
  Mesh,
  ShaderMaterial,
  Vector2,
  type BufferGeometry,
  type DataTexture,
  type IUniform,
} from 'three';
import type { Vec } from '../../math/forms';
import { strandGeometry, strandTexture, type Strand } from '../sphere3/strands';
import { shadowFragment, TONES, tubeFragment, tubeVertex } from './shaders';

/** A closed curve on the 3-sphere, the first point again at the end, with the time at each. */
export interface Curve {
  points: ArrayLike<number>;
  times: ArrayLike<number>;
  colour: string;
}

interface Look {
  radius: number;
  sides: number;
  metal?: boolean;
  /** How bright a tube is behind the bead. */
  trail?: number;
}

/** Tubes along closed curves, all or a part of each. */
export class Tube {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** A coarser one that casts the shadows. */
  readonly caster: Mesh<BufferGeometry, ShaderMaterial>;
  /** The length of the first curve up to each of its points (radians). */
  lengths = [0];
  private readonly own = {
    uPoints: { value: null as DataTexture | null },
    uRadius: { value: 0 },
    uSides: { value: 0 },
    uMetal: { value: false },
    uTone: { value: Array.from({ length: TONES }, () => new Color()) },
    uSpan: { value: new Vector2(-1, Infinity) },
    uCount: { value: TONES },
    uPicked: { value: -1 },
    uTrail: { value: 0 },
  };

  constructor(
    shared: Record<string, IUniform>,
    private readonly look: Look,
  ) {
    this.own.uRadius.value = look.radius;
    this.own.uSides.value = look.sides;
    this.own.uMetal.value = look.metal ?? false;
    this.own.uTrail.value = look.trail ?? 0;
    this.mesh = this.tube(shared, tubeFragment);
    this.caster = this.tube(shared, shadowFragment);
  }

  /** Take other curves; `coarse` draws them with a quarter of the triangles. */
  set(curves: Curve[], coarse: boolean): void {
    this.clear();
    const { texture, starts } = strandTexture(curves.map(strandOf));
    this.own.uPoints.value = texture;
    curves.forEach(({ colour }, c) => this.own.uTone.value[c].set(colour));
    this.lengths = lengthsOf(curves[0]);
    this.caster.geometry = strandGeometry(starts, this.look.sides, 2);
    this.mesh.geometry = coarse ? this.caster.geometry : strandGeometry(starts, this.look.sides);
  }

  set visible(on: boolean) {
    this.mesh.visible = this.caster.visible = on;
  }

  /** Draw the first curve between these lengths; null for a closed tube. */
  span(part: [number, number] | null): void {
    this.own.uSpan.value.set(...(part ?? [-1, Infinity]));
  }

  /** Draw so many of the curves, a fraction of one as a thinner tube. */
  count(curves: number): void {
    this.own.uCount.value = curves;
    for (const { geometry } of [this.mesh, this.caster]) {
      const last = geometry.groups[Math.ceil(curves) - 1];
      geometry.setDrawRange(0, last ? last.start + last.count : 0);
    }
  }

  /** Draw one of the curves thicker, or none for −1. */
  pick(curve: number): void {
    this.own.uPicked.value = curve;
  }

  dispose(): void {
    this.clear();
    for (const m of [this.mesh, this.caster]) m.material.dispose();
  }

  private clear(): void {
    this.own.uPoints.value?.dispose();
    for (const m of [this.mesh, this.caster]) m.geometry.dispose();
  }

  private tube(shared: Record<string, IUniform>, fragmentShader: string) {
    const uniforms = { ...shared, ...this.own };
    const material = new ShaderMaterial({ vertexShader: tubeVertex, fragmentShader, uniforms });
    const mesh = new Mesh<BufferGeometry, ShaderMaterial>(undefined, material);
    // The shaders place the vertices.
    mesh.frustumCulled = false;
    return mesh;
  }
}

const pointOf = ({ points }: Curve, i: number): Vec => [0, 1, 2, 3].map((k) => points[4 * i + k]);

function lengthsOf(curve: Curve): number[] {
  const lengths = [0];
  for (let i = 1; i < curve.times.length; i++) {
    const [p, q] = [pointOf(curve, i - 1), pointOf(curve, i)];
    lengths.push(lengths[i - 1] + Math.hypot(...p.map((x, k) => x - q[k])));
  }
  return lengths;
}

function strandOf(curve: Curve, c: number): Strand {
  const lengths = lengthsOf(curve);
  const last = lengths.length - 1;
  const points = lengths.map((_, i) => {
    const p = pointOf(curve, i);
    const before = pointOf(curve, i ? i - 1 : last - 1);
    const after = pointOf(curve, i < last ? i + 1 : 1);
    const v = after.map((x, k) => x - before[k]);
    const along = v.reduce((s, x, k) => s + x * p[k], 0);
    return { p, v: v.map((x, k) => x - along * p[k]) };
  });
  return { points, more: lengths.map((l, i) => [curve.times[i], l, curve.times[last], c]) };
}
