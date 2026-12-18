import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Mesh,
  Points,
  ShaderMaterial,
  type Scene,
} from 'three';
import type { ChamberGraph, Geometry } from '../../engine/api';
import { FACE_COLOURS } from '../../theme';
import { projectionChunk, projectionUniforms } from './projection';

/** Pieces of a long geodesic side, projected exactly at their ends, and a piece's length. */
const SAMPLES = 6;
const PIECE = 0.1;
const EDGE = new Color('#d9e0ec');
const TINT = [0.35, 0.55, 0.95, 0.07];

/**
 * The exact reflection graph over the disk (Fig. 2a): the chambers of the fundamental domain
 * tinted, the rank-2 cells filled, the edges, and the roots. Geometry stays in model
 * coordinates and is projected by the vertex shaders, so navigation only changes uniforms.
 * Model coordinates are the position attribute. Points are scaled to x0 = 1 (the Klein model; unit length on the sphere), where geodesics
 * are straight, so sides interpolated linearly project to exact arcs.
 */
export class GraphOverlay {
  readonly uniforms = {
    ...projectionUniforms(),
    uDpr: { value: 1 },
    uOrbit: { value: new Color() },
  };
  private readonly tint = new Mesh(new BufferGeometry(), fillMaterial(this.uniforms));
  private readonly cells = new Mesh(new BufferGeometry(), fillMaterial(this.uniforms));
  private readonly edges = new Mesh(new BufferGeometry(), edgeMaterial(this.uniforms));
  private readonly points = new Points(new BufferGeometry(), pointMaterial(this.uniforms));

  constructor(scene: Scene) {
    [this.tint, this.cells, this.edges, this.points].forEach((o, k) => {
      o.renderOrder = 1 + k;
      o.frustumCulled = false;
      o.visible = false;
      scene.add(o);
    });
  }

  show(graph: ChamberGraph | null, geometry: Geometry, orbit: string): void {
    const parts = [this.tint, this.cells, this.edges, this.points];
    parts.forEach((o) => {
      o.geometry.dispose();
      o.visible = graph !== null;
    });
    if (!graph) return;
    const sphere = geometry === 'spherical';
    const at = (a: ArrayLike<number>, k: number) =>
      klein([a[3 * k], a[3 * k + 1], a[3 * k + 2]], sphere);
    // Incentres are finite points, so never at infinity.
    const pos = Array.from({ length: graph.count }, (_, v) => at(graph.positions, v)!);
    this.uniforms.uOrbit.value.set(orbit);
    this.tint.geometry = fans(
      pos.flatMap((centre, v) => {
        const corners = Array.from({ length: graph.corners }, (_, k) =>
          at(graph.chambers, graph.corners * v + k),
        );
        // A Euclidean chamber with a vertex at infinity has no finite polygon to fill.
        return corners.some((c) => c === null) ? [] : [{ centre, ring: corners as number[][] }];
      }),
      () => TINT,
    );
    const cells = Array.from({ length: graph.cells.m.length }, (_, k) => {
      const ring = Array.from(
        graph.cells.vertices.subarray(graph.cells.offsets[k], graph.cells.offsets[k + 1]),
        (v) => pos[v],
      );
      const centre = ring[0].map((_, i) => ring.reduce((s, p) => s + p[i], 0) / ring.length);
      return { centre, ring, m: graph.cells.m[k] };
    });
    this.cells.geometry = fans(cells, (k) => {
      const c = new Color(FACE_COLOURS[cells[k].m][0]);
      return [c.r, c.g, c.b, 0.82];
    });
    this.edges.geometry = ribbons(
      Array.from({ length: graph.edgeGen.length }, (_, e) => [
        pos[graph.edges[2 * e]],
        pos[graph.edges[2 * e + 1]],
      ]),
    );
    const points = new BufferGeometry();
    points.setAttribute('position', new BufferAttribute(Float32Array.from(pos.flat()), 3));
    points.setAttribute(
      'size',
      new BufferAttribute(
        Float32Array.from(graph.depth, (d) => (d === 0 ? 11 : 5)),
        1,
      ),
    );
    this.points.geometry = points;
  }

  dispose(): void {
    for (const o of [this.tint, this.cells, this.edges, this.points]) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }
}

/** x/x0 in the plane models, x/|x| on the sphere; null for a point at infinity of the plane. */
function klein(x: number[], sphere: boolean): number[] | null {
  const s = sphere ? Math.hypot(...x) : x[0];
  return Math.abs(s) < 1e-12 ? null : x.map((c) => c / s);
}

function along(a: number[], b: number[], t: number): number[] {
  return a.map((x, i) => x + t * (b[i] - x));
}

/** Triangles from a centre to each sampled side of a closed ring, coloured per polygon. */
function fans(
  polygons: { centre: number[]; ring: number[][] }[],
  colour: (k: number) => number[],
): BufferGeometry {
  const model: number[] = [];
  const colours: number[] = [];
  polygons.forEach(({ centre, ring }, k) => {
    const c = colour(k);
    ring.forEach((a, s) => {
      const b = ring[(s + 1) % ring.length];
      const n = Math.min(SAMPLES, Math.ceil(Math.hypot(...a.map((x, i) => x - b[i])) / PIECE));
      for (let t = 0; t < n; t++) {
        model.push(...centre, ...along(a, b, t / n), ...along(a, b, (t + 1) / n));
        colours.push(...c, ...c, ...c);
      }
    });
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from(model), 3));
  g.setAttribute('colour', new BufferAttribute(Float32Array.from(colours), 4));
  return g;
}

/** Quads along each sampled edge, widened in screen space by the vertex shader. */
function ribbons(segments: number[][][]): BufferGeometry {
  const from: number[] = [];
  const to: number[] = [];
  const corner: number[] = [];
  const index: number[] = [];
  for (const [a, b] of segments) {
    for (let t = 0; t < SAMPLES; t++) {
      const [p, q] = [along(a, b, t / SAMPLES), along(a, b, (t + 1) / SAMPLES)];
      const base = from.length / 3;
      for (const [side, end] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 1],
      ]) {
        from.push(...p);
        to.push(...q);
        corner.push(side, end);
      }
      index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('start', new BufferAttribute(Float32Array.from(from), 3));
  g.setAttribute('end', new BufferAttribute(Float32Array.from(to), 3));
  g.setAttribute('corner', new BufferAttribute(Float32Array.from(corner), 2));
  // Three.js wants a position attribute to know the vertex count.
  g.setAttribute('position', new BufferAttribute(new Float32Array(from.length), 3));
  g.setIndex(index);
  return g;
}

type Uniforms = GraphOverlay['uniforms'];

function fillMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${projectionChunk}
      attribute vec4 colour;
      varying vec4 vColour;
      void main() {
        float visible;
        gl_Position = clip(screen(position, visible));
        vColour = vec4(colour.rgb, colour.a * visible);
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColour;
      void main() {
        gl_FragColor = vColour;
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}

function edgeMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uColour: { value: EDGE } },
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      attribute vec3 start;
      attribute vec3 end;
      attribute vec2 corner;
      varying float vVisible;
      void main() {
        float va;
        float vb;
        vec2 a = screen(start, va);
        vec2 b = screen(end, vb);
        vec2 d = b - a;
        vec2 n = length(d) > 1e-6 ? normalize(vec2(-d.y, d.x)) : vec2(0.0);
        gl_Position = clip(mix(a, b, corner.y) + n * corner.x * 0.75 * uDpr);
        vVisible = min(va, vb);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColour;
      varying float vVisible;
      void main() {
        gl_FragColor = vec4(uColour, 0.9 * vVisible);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}

function pointMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      attribute float size;
      varying float vVisible;
      varying float vSize;
      void main() {
        float visible;
        gl_Position = clip(screen(position, visible));
        vSize = size * uDpr;
        gl_PointSize = vSize;
        vVisible = visible;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uOrbit;
      varying float vVisible;
      varying float vSize;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float edge = 2.0 / vSize;
        float alpha = (1.0 - smoothstep(1.0 - edge, 1.0, r)) * vVisible;
        if (alpha <= 0.0) discard;
        // A dark rim keeps the points distinct on the filled cells.
        vec3 colour = mix(uOrbit, vec3(0.03, 0.04, 0.06), smoothstep(0.62, 0.78, r));
        gl_FragColor = vec4(colour, alpha);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}
