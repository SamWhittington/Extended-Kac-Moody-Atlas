import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  DoubleSide,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  type BlendingDstFactor,
  type Camera,
  type WebGLRenderer,
} from 'three';
import type { ComplexTime } from '../../engine/api';
import { drawnChanges } from './bounds';
import { PAINTS } from './palette';
import { markFragment, markVertex, NODES, ROW, tileFragment, tileVertex } from './shaders';

/** How the plane lies on the screen, in device pixels: its point x + iy is in the middle. */
export interface Placing {
  x: number;
  y: number;
  /** Pixels to a unit of time. */
  scale: number;
  /** The size of the canvas, and the middle of what is free of the panel. */
  size: Vector2;
  middle: Vector2;
  dpr: number;
}

/** Marks nearer to each other than this (CSS pixels) are not told apart. */
const APART = 6;

/** A square and its mirror image, told apart by z: two triangles each. */
const SQUARES = [1, -1].flatMap((z) =>
  [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ].flatMap(([x, y]) => [x, y, z]),
);

/** The materials, which all layers share: their programs stay when a layer goes. */
export class Paint {
  readonly uniforms = {
    uSeries: { value: null as DataTexture | null },
    uNodes: { value: 1 },
    uNear: { value: new Int32Array(4 * NODES) },
    uTimes: { value: new Float32Array(4 * NODES) },
    uColours: { value: PAINTS },
    uSize: { value: new Vector2() },
    uScale: { value: 1 },
    uDpr: { value: 1 },
    uShare: { value: 1 },
    uReal: { value: new Vector2() },
    uAbove: { value: new Vector2() },
    uBelow: { value: new Vector2() },
  };
  /** Layers add up, each with its share, so that one can turn into another. */
  readonly tiles = this.material(tileVertex, tileFragment, OneFactor);
  readonly marks = this.material(markVertex, markFragment, OneMinusSrcAlphaFactor);

  dispose(): void {
    this.tiles.dispose();
    this.marks.dispose();
  }

  private material(vertexShader: string, fragmentShader: string, blendDst: BlendingDstFactor) {
    return new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
      side: DoubleSide,
      depthTest: false,
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst,
    });
  }
}

/** One solution in the plane of complex times: its tiles, and the marks on the real axis. */
export class Layer {
  private readonly scene = new Group();
  private readonly series: DataTexture;
  private readonly near = new Int32Array(4 * NODES);
  private readonly times = new Float32Array(4 * NODES);
  private readonly tiles: InstancedBufferGeometry;
  private readonly changes: number[];
  private readonly marks = new BufferGeometry();
  /** Tiles are placed from this point of their grid, near all of them. */
  private readonly origin: { x: number; y: number };

  constructor(
    readonly data: ComplexTime,
    private readonly paint: Paint,
  ) {
    const { tiles, cartan, series } = data;
    // Differences on the grid are exact in single precision. Where the real axis is in sight they
    // are taken from there, so that the mirror images meet the tiles exactly.
    let onAxis = false;
    for (let i = 1; i < tiles.length; i += 3) onAxis ||= tiles[i] === tiles[i + 1] / 2;
    this.origin = { x: tiles[0], y: onAxis ? 0 : tiles[1] };
    this.series = texture(series);
    cartan.forEach((_, i) => {
      let k = 4 * i;
      cartan.forEach((row, j) => {
        if (j !== i && row[i]) [this.near[k], this.times[k++]] = [j, -row[i]];
      });
    });
    this.tiles = this.squares();
    this.changes = drawnChanges(data);
    this.marks.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(3 * this.changes.length), 3),
    );
    this.scene.add(new Mesh(this.tiles, paint.tiles), new Points(this.marks, paint.marks));
    this.scene.children.forEach((part, k) => {
      part.frustumCulled = false;
      part.renderOrder = k;
    });
  }

  draw(renderer: WebGLRenderer, camera: Camera, placing: Placing, share: number): void {
    const { x, y, scale, size, middle, dpr } = placing;
    const { from, to, cartan } = this.data;
    const across = (t: number) => middle.x + (t - x) * scale;
    // Numbers of single precision, and no infinite ones.
    const within = (px: number) => Math.min(Math.max(px, -1e5), 1e5);
    const u = this.paint.uniforms;
    u.uSeries.value = this.series;
    u.uNodes.value = cartan.length;
    u.uNear.value = this.near;
    u.uTimes.value = this.times;
    u.uSize.value.copy(size);
    u.uScale.value = scale;
    u.uDpr.value = dpr;
    u.uShare.value = share;
    u.uReal.value.set(within(across(from)), within(across(to)));
    u.uAbove.value.set(across(this.origin.x), middle.y + (this.origin.y - y) * scale);
    u.uBelow.value.set(across(this.origin.x), middle.y - (this.origin.y + y) * scale);
    this.placeMarks(across, middle.y - y * scale, size.x, dpr);
    renderer.render(this.scene, camera);
  }

  dispose(): void {
    this.series.dispose();
    this.tiles.dispose();
    this.marks.dispose();
  }

  private placeMarks(across: (t: number) => number, y: number, width: number, dpr: number): void {
    const at = this.marks.getAttribute('position') as BufferAttribute;
    let count = 0;
    let last = -Infinity;
    for (const t of this.changes) {
      const x = across(t);
      if (x < 0 || x > width || x - last < APART * dpr) continue;
      at.setXYZ(count++, x, y, 0);
      last = x;
    }
    at.needsUpdate = true;
    this.marks.setDrawRange(0, count);
  }

  private squares(): InstancedBufferGeometry {
    const { tiles, corners, levels } = this.data;
    const { x, y } = this.origin;
    const offsets = tiles.map((c, i) => c - [x, y, 0][i % 3]);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(SQUARES), 3));
    g.setAttribute('aTile', new InstancedBufferAttribute(Float32Array.from(offsets), 3));
    g.setAttribute('aCorners', new InstancedBufferAttribute(corners, 4));
    g.setAttribute('aLevel', new InstancedBufferAttribute(levels, 3));
    g.instanceCount = tiles.length / 3;
    return g;
  }
}

function texture(series: Float32Array): DataTexture {
  const rows = Math.max(1, Math.ceil(series.length / 4 / ROW));
  const data = new Float32Array(4 * ROW * rows);
  data.set(series);
  const t = new DataTexture(data, ROW, rows, RGBAFormat, FloatType);
  t.needsUpdate = true;
  return t;
}
