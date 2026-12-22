import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial } from 'three';
import { projectionChunk, projectionUniforms } from './projection';

/**
 * What the overlays over the disk are drawn with: geometry in model coordinates, scaled to the
 * Klein model where geodesics are straight, projected per vertex by the shaders, so navigation
 * changes only uniforms.
 */

/** Pieces of a long geodesic side, projected exactly at their ends, and a piece's length. */
const SAMPLES = 6;
const PIECE = 0.1;

/** Uniforms shared by the overlays: the projection, and the device pixel ratio. */
export function overlayUniforms() {
  return { ...projectionUniforms(), uDpr: { value: 1 } };
}

export type Uniforms = ReturnType<typeof overlayUniforms>;

/** x/x0 in the plane models, x/|x| on the sphere; null for a point at infinity of the plane. */
export function klein(x: number[], sphere: boolean): number[] | null {
  const s = sphere ? Math.hypot(...x) : x[0];
  return Math.abs(s) < 1e-12 ? null : x.map((c) => c / s);
}

function along(a: number[], b: number[], t: number): number[] {
  return a.map((x, i) => x + t * (b[i] - x));
}

/** Triangles from a centre to each sampled side of a closed ring, coloured per polygon. */
export function fans(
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

/**
 * Quads along each segment (straight in the Klein model, so a geodesic), cut into pieces that
 * are projected exactly at their ends and widened in screen space by the vertex shader.
 *
 * `reach` places segment k along a run, at the point p of it: the ribbon is drawn in full up to
 * the material's uReach and faintly beyond it, so that a trajectory lights up as it is travelled.
 */
export function ribbons(
  segments: number[][][],
  tint: (k: number) => number[],
  samples = SAMPLES,
  reach?: (k: number, p: number[]) => number,
): BufferGeometry {
  const from: number[] = [];
  const to: number[] = [];
  const corner: number[] = [];
  const tints: number[] = [];
  const reaches: number[] = [];
  const index: number[] = [];
  segments.forEach(([a, b], k) => {
    const c = tint(k);
    for (let t = 0; t < samples; t++) {
      const [p, q] = [along(a, b, t / samples), along(a, b, (t + 1) / samples)];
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
        tints.push(...c);
        if (reach) reaches.push(reach(k, end ? q : p));
      }
      index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('start', new BufferAttribute(Float32Array.from(from), 3));
  g.setAttribute('end', new BufferAttribute(Float32Array.from(to), 3));
  g.setAttribute('corner', new BufferAttribute(Float32Array.from(corner), 2));
  g.setAttribute('tint', new BufferAttribute(Float32Array.from(tints), 4));
  // Without a run every vertex is at 0, which any reach has passed.
  g.setAttribute(
    'reach',
    new BufferAttribute(
      reach ? Float32Array.from(reaches) : new Float32Array(corner.length / 2),
      1,
    ),
  );
  // Three.js wants a position attribute to know the vertex count.
  g.setAttribute('position', new BufferAttribute(new Float32Array(from.length), 3));
  g.setIndex(index);
  return g;
}

/** Round points, filled or as rings, with a size in CSS pixels and a colour each. */
export function dots(points: { at: number[]; size: number; tint: number[]; ring?: boolean }[]) {
  const g = new BufferGeometry();
  g.setAttribute(
    'position',
    new BufferAttribute(Float32Array.from(points.flatMap((p) => p.at)), 3),
  );
  g.setAttribute(
    'size',
    new BufferAttribute(
      Float32Array.from(points, (p) => p.size),
      1,
    ),
  );
  g.setAttribute('tint', new BufferAttribute(Float32Array.from(points.flatMap((p) => p.tint)), 3));
  g.setAttribute(
    'ring',
    new BufferAttribute(
      Float32Array.from(points, (p) => (p.ring ? 1 : 0)),
      1,
    ),
  );
  return g;
}

export function fillMaterial(uniforms: Uniforms): ShaderMaterial {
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

/** Opacity of the part of a run that lies beyond the material's reach. */
const AHEAD = 0.2;

/**
 * Ribbons of the given half-width in CSS pixels, coloured by their tint. Those placed along a
 * run are faint beyond uReach (which starts at infinity: everything in full).
 */
export function edgeMaterial(uniforms: Uniforms, halfWidth: number): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...uniforms, uHalfWidth: { value: halfWidth }, uReach: { value: Infinity } },
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      uniform float uHalfWidth;
      attribute vec3 start;
      attribute vec3 end;
      attribute vec2 corner;
      attribute vec4 tint;
      attribute float reach;
      varying float vVisible;
      varying vec4 vTint;
      varying float vReach;
      void main() {
        float va;
        float vb;
        vReach = reach;
        vec2 a = screen(start, va);
        vec2 b = screen(end, vb);
        vec2 d = b - a;
        vec2 n = length(d) > 1e-6 ? normalize(vec2(-d.y, d.x)) : vec2(0.0);
        gl_Position = clip(mix(a, b, corner.y) + n * corner.x * uHalfWidth * uDpr);
        vVisible = min(va, vb);
        vTint = tint;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uReach;
      varying float vVisible;
      varying vec4 vTint;
      varying float vReach;
      void main() {
        float travelled = vReach <= uReach ? 1.0 : ${AHEAD.toFixed(2)};
        gl_FragColor = vec4(vTint.rgb, vTint.a * vVisible * travelled);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}

/** Round points with a dark rim, or rings. */
export function pointMaterial(uniforms: Uniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${projectionChunk}
      uniform float uDpr;
      attribute float size;
      attribute vec3 tint;
      attribute float ring;
      varying float vVisible;
      varying float vSize;
      varying vec3 vTint;
      varying float vRing;
      void main() {
        float visible;
        gl_Position = clip(screen(position, visible));
        vSize = size * uDpr;
        gl_PointSize = vSize;
        vVisible = visible;
        vTint = tint;
        vRing = ring;
      }`,
    fragmentShader: /* glsl */ `
      varying float vVisible;
      varying float vSize;
      varying vec3 vTint;
      varying float vRing;
      void main() {
        float r = length(gl_PointCoord * 2.0 - 1.0);
        float edge = 2.0 / vSize;
        float alpha = (1.0 - smoothstep(1.0 - edge, 1.0, r)) * vVisible;
        // A ring keeps the band between 0.7 and 1.
        if (vRing > 0.5) alpha *= smoothstep(0.62 - edge, 0.62 + edge, r);
        if (alpha <= 0.0) discard;
        // A dark rim keeps the points distinct on the filled cells.
        vec3 colour = mix(vTint, vec3(0.03, 0.04, 0.06), vRing > 0.5 ? 0.0 : smoothstep(0.62, 0.78, r));
        gl_FragColor = vec4(colour, alpha);
      }`,
    transparent: true,
    depthTest: false,
    side: DoubleSide, // orientation varies with the geometry
  });
}
