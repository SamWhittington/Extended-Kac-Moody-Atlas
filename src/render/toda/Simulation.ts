import {
  BufferAttribute,
  BufferGeometry,
  FloatType,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  LinearMipmapNearestFilter,
  Mesh,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  RawShaderMaterial,
  RGBAFormat,
  Scene,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { TodaModel } from '../../engine/api';
import { dropShader, groupsOf, MAX_DROPS, planeShader, stepShader, vertexShader } from './shaders';

/** A bump of the field: where (cells), how large, and the u_i of its direction. */
export interface Drop {
  x: number;
  y: number;
  size: number;
  direction: number[];
}

export interface Grid {
  columns: number;
  rows: number;
  /** The side of a cell, in the units of the theory. */
  cell: number;
  /** Cells round the picture that soak up what leaves it. */
  margin: number;
}

/** dt over the side of a cell: well inside the limit of the leapfrog, for the masses as well. */
const COURANT = 0.4;
/** A drop forms over this time: a sudden one would send out ripples finer than the grid carries. */
const FORMING = 0.32;
/** The width of a drop: exp(−d²/WIDTH). */
const WIDTH = 0.16;

/** A full-screen pass with a shader of its own. */
export class Pass {
  readonly material: RawShaderMaterial;
  private readonly scene = new Scene();

  constructor(fragmentShader: string, uniforms: Record<string, IUniform>) {
    this.material = new RawShaderMaterial({
      glslVersion: GLSL3,
      vertexShader,
      fragmentShader,
      uniforms,
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.scene.add(new Mesh(TRIANGLE, this.material));
  }

  render(renderer: WebGLRenderer, target: WebGLRenderTarget | null): void {
    renderer.setRenderTarget(target);
    renderer.render(this.scene, CAMERA);
    renderer.setRenderTarget(null);
  }

  dispose(): void {
    this.material.dispose();
  }
}

const CAMERA = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
const TRIANGLE = new BufferGeometry();
TRIANGLE.setAttribute(
  'position',
  new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3),
);

/** The fields at one time: render targets of a few textures each, as many as can be written at once. */
type Fields = WebGLRenderTarget[];

/**
 * A Toda field theory on a grid of the plane, stepped on the graphics card. Three copies of the
 * fields take turns as now, before, and the one being written.
 */
export class Simulation {
  readonly dt: number;
  /** The time of `now`. */
  time = 0;
  private now: Fields;
  private before: Fields;
  private spare: Fields;
  private readonly steps: Pass[];
  private readonly adds: Pass[];
  private readonly view: Pass;
  /** The field as seen, and its sizes with their mean in the last level. */
  readonly seen: WebGLRenderTarget;
  private readonly formingSteps: number;
  private forming: (Drop & { left: number })[] = [];
  private readonly chunks: [number, number][] = [];

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly model: TodaModel,
    readonly grid: Grid,
  ) {
    this.dt = COURANT * grid.cell;
    this.formingSteps = Math.ceil(FORMING / this.dt);
    const groups = groupsOf(model.fields);
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const most = gl.getParameter(gl.MAX_DRAW_BUFFERS) as number;
    for (let g = 0; g < groups; g += most) this.chunks.push([g, Math.min(groups, g + most)]);

    const samplers = (name: string, from = 0, to = groups) =>
      Object.fromEntries(
        Array.from({ length: to - from }, (_, k) => [`${name}${from + k}`, { value: null }]),
      );
    this.steps = this.chunks.map(
      ([a, b]) =>
        new Pass(stepShader(model, a, b), {
          ...samplers('uNow'),
          ...samplers('uBefore', a, b),
          uStep: { value: this.dt },
          uCell: { value: grid.cell },
          uMargin: { value: grid.margin },
        }),
    );
    this.adds = this.chunks.map(
      ([a, b]) =>
        new Pass(dropShader(model, a, b), {
          ...samplers('uFrom'),
          uCount: { value: 0 },
          uDrops: { value: Array.from({ length: MAX_DROPS }, () => new Vector3()) },
          uPush: { value: Array.from({ length: MAX_DROPS * groups }, () => new Vector4()) },
          uWidth: { value: Math.max(WIDTH / grid.cell ** 2, 5) },
        }),
    );
    this.view = new Pass(planeShader(model), {
      ...samplers('uNow'),
      ...samplers('uBefore'),
      uPart: { value: 1 },
    });
    [this.now, this.before, this.spare] = [this.fields(), this.fields(), this.fields()];
    this.seen = new WebGLRenderTarget(grid.columns, grid.rows, {
      count: 2,
      type: HalfFloatType,
      format: RGBAFormat,
      minFilter: LinearMipmapNearestFilter,
      magFilter: LinearFilter,
      generateMipmaps: true,
      depthBuffer: false,
    });
    this.clear();
  }

  clear(): void {
    this.time = 0;
    this.forming = [];
    const { renderer } = this;
    for (const target of [...this.now, ...this.before, ...this.spare]) {
      renderer.setRenderTarget(target);
      renderer.clear(true, false, false);
    }
    renderer.setRenderTarget(null);
  }

  drop(drop: Drop): void {
    this.forming.push({ ...drop, left: this.formingSteps });
  }

  /** Let the drops that are forming form without time passing. */
  form(): void {
    while (this.forming.length) this.grow();
  }

  step(): void {
    this.grow();
    this.steps.forEach((pass, c) => {
      const u = pass.material.uniforms;
      this.bind(u, 'uNow', this.now);
      const [a, b] = this.chunks[c];
      for (let g = a; g < b; g++) u[`uBefore${g}`].value = this.texture(this.before, g);
      pass.render(this.renderer, this.spare[c]);
    });
    [this.now, this.before, this.spare] = [this.spare, this.now, this.before];
    this.time += this.dt;
  }

  /** Draw the field at a time between the last two steps: `part` of the way from before to now. */
  show(part: number): void {
    const u = this.view.material.uniforms;
    this.bind(u, 'uNow', this.now);
    this.bind(u, 'uBefore', this.before);
    u.uPart.value = part;
    this.view.render(this.renderer, this.seen);
  }

  dispose(): void {
    for (const t of [...this.now, ...this.before, ...this.spare, this.seen]) t.dispose();
    for (const p of [...this.steps, ...this.adds, this.view]) p.dispose();
  }

  /** Add the next part of the drops that are forming, at rest: to both times alike. */
  private grow(): void {
    const { forming } = this;
    if (!forming.length) return;
    const groups = groupsOf(this.model.fields);
    const batch = forming.slice(0, MAX_DROPS);
    for (const pass of this.adds) {
      const u = pass.material.uniforms;
      u.uCount.value = batch.length;
      batch.forEach((d, k) => {
        u.uDrops.value[k].set(d.x, d.y, d.size / this.formingSteps);
        for (let g = 0; g < groups; g++) {
          const at = (c: number) => d.direction[4 * g + c] ?? 0;
          u.uPush.value[groups * k + g].set(at(0), at(1), at(2), at(3));
        }
      });
    }
    for (const which of ['now', 'before'] as const) {
      this.adds.forEach((pass, c) => {
        this.bind(pass.material.uniforms, 'uFrom', this[which]);
        pass.render(this.renderer, this.spare[c]);
      });
      [this[which], this.spare] = [this.spare, this[which]];
    }
    for (const d of batch) d.left--;
    this.forming = forming.filter((d) => d.left > 0);
  }

  private fields(): Fields {
    const { columns, rows } = this.grid;
    return this.chunks.map(
      ([a, b]) =>
        new WebGLRenderTarget(columns, rows, {
          count: b - a,
          type: FloatType,
          format: RGBAFormat,
          minFilter: NearestFilter,
          magFilter: NearestFilter,
          depthBuffer: false,
        }),
    );
  }

  private texture(fields: Fields, group: number): Texture {
    const c = this.chunks.findIndex(([a, b]) => group >= a && group < b);
    return fields[c].textures[group - this.chunks[c][0]];
  }

  private bind(uniforms: Record<string, IUniform>, name: string, fields: Fields): void {
    for (let g = 0; g < groupsOf(this.model.fields); g++)
      uniforms[`${name}${g}`].value = this.texture(fields, g);
  }
}
