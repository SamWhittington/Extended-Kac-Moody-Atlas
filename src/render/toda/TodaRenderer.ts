import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector2 } from 'three';
import type { TodaModel } from '../../engine/api';
import { Pass } from '../Pass';
import { Stage } from '../stage';
import { shadeShader } from './shaders';
import { Simulation, type Grid } from './Simulation';

/** Which way a drop pushes the field. */
export type Direction =
  /** Round the Coxeter plane, each drop further than the last. */
  | { kind: 'wheel' }
  /** Along a root, or along the field of one particle. */
  | { kind: 'root' | 'mass'; index: number };

/** What fits across the smaller side of the picture, in the units of the theory. */
const ACROSS = 27;
/** Units outside the picture where waves are soaked up. */
const MARGIN = 2.5;
/** The first drops: so many on a circle of this radius. */
const FLOWER = { drops: 6, radius: 5.4 };
/** The time at which the first drops have met. */
const FLOWERING = 6.4;
/** The size of a drop, and of those a drag leaves behind it. */
const SIZE = 3.2;
const TRAIL = { size: 1.3, apart: 0.9 };
/** CSS pixels to a cell, finest first; the machine decides. */
const CELLS = [1.5, 2, 2.6, 3.4, 4.5, 6];
/** What the steps of a frame may cost (ms), at the fastest speed offered. */
const BUDGET_MS = 7;
const MAX_STEPS = 8;
/** The golden angle: directions round the wheel that never repeat. */
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Waves of a Toda field theory, simulated and drawn as they move. */
export class TodaRenderer {
  private readonly stage: Stage;
  private readonly shade = new Pass(shadeShader, {
    uSeen: { value: null },
    uSizes: { value: null },
    uOrigin: { value: new Vector2() },
    uPerPixel: { value: 1 },
    uCell: { value: 1 },
  });
  private model: TodaModel | null = null;
  private simulation: Simulation | null = null;
  private direction: Direction = { kind: 'wheel' };
  private playing = true;
  private speed = 1;
  /** The time shown, a little behind that of the last step. */
  private time = 0;
  private last = 0;
  private gap = 16;
  private steps = MAX_STEPS;
  private turned = 0;
  private count = 0;
  private drawing: { x: number; y: number } | null = null;
  private told = -1;
  /** CSS pixels to a cell, once the machine has been timed. */
  private pixels = 0;

  constructor(
    host: HTMLElement,
    private readonly onTime: (t: number) => void = () => {},
  ) {
    this.stage = new Stage(
      host,
      () => this.draw(),
      () => this.restart(),
    );
    Object.assign(this.shade.material, {
      transparent: true,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      premultipliedAlpha: true,
    });
    this.stage.renderer.autoClear = false;
    const { canvas } = this.stage;
    canvas.style.cursor = 'crosshair';
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('dblclick', this.restart);
  }

  /** Whether this machine can render to the textures the fields need. */
  get supported(): boolean {
    return this.stage.renderer.extensions.has('EXT_color_buffer_float');
  }

  show(model: TodaModel): void {
    this.model = model;
    this.rebuild();
  }

  setDirection(direction: Direction): void {
    this.direction = direction;
    this.restart();
  }

  setPlaying(on: boolean): void {
    this.playing = on;
    this.last = 0;
    this.stage.invalidate();
  }

  setSpeed(speed: number): void {
    this.speed = speed;
  }

  /** Still water, and the first drops. */
  restart = (): void => {
    const { width, height } = this.stage;
    const grid = this.simulation?.grid;
    if (!grid || !fits(grid, this.gridFor(width, height))) return this.rebuild();
    this.simulation!.clear();
    this.begin();
  };

  dispose(): void {
    const { canvas } = this.stage;
    canvas.removeEventListener('pointerdown', this.down);
    canvas.removeEventListener('pointermove', this.move);
    canvas.removeEventListener('pointerup', this.up);
    canvas.removeEventListener('pointercancel', this.up);
    canvas.removeEventListener('dblclick', this.restart);
    this.simulation?.dispose();
    this.shade.dispose();
    this.stage.dispose();
  }

  /** CSS pixels to a unit. */
  private get unit(): number {
    const { width, height, inset } = this.stage;
    return Math.min(width - inset, height) / ACROSS;
  }

  private gridFor(width: number, height: number, pixels = this.pixels): Grid {
    const cell = pixels / this.unit;
    const margin = Math.ceil(MARGIN / cell);
    return {
      columns: Math.ceil(width / pixels) + 2 * margin,
      rows: Math.ceil(height / pixels) + 2 * margin,
      cell,
      margin,
    };
  }

  private rebuild(): void {
    const { model, stage } = this;
    if (!model || stage.width < 2 || !this.supported) return;
    this.pixels = this.finest(model);
    this.simulation?.dispose();
    this.simulation = new Simulation(
      stage.renderer,
      model,
      this.gridFor(stage.width, stage.height),
    );
    this.begin();
  }

  /**
   * The finest cells for which the steps of a frame fit the budget: on a coarse grid a few steps
   * are timed; their cost goes as the number of cells, and there are as many more to a second as
   * the cells are smaller.
   */
  private finest(model: TodaModel): number {
    const { stage } = this;
    const coarse = CELLS[CELLS.length - 1];
    const trial = new Simulation(
      stage.renderer,
      model,
      this.gridFor(stage.width, stage.height, coarse),
    );
    const run = (steps: number) => {
      for (let k = 0; k < steps; k++) trial.step();
      this.finish();
    };
    run(2);
    const times = [0, 1, 2].map(() => {
      const started = performance.now();
      run(4);
      return (performance.now() - started) / 4;
    });
    trial.dispose();
    const cost = Math.min(...times);
    const fits = (pixels: number) => {
      const scale = coarse / pixels;
      const perFrame = this.speed / 60 / (trial.dt / scale);
      return cost * scale ** 2 * Math.max(perFrame, 1) <= BUDGET_MS;
    };
    return CELLS.find(fits) ?? coarse;
  }

  private finish(): void {
    const gl = this.stage.renderer.getContext();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  private begin(): void {
    const { width, height, inset } = this.stage;
    this.time = 0;
    this.last = 0;
    this.turned = 0;
    this.count = 0;
    this.steps = MAX_STEPS;
    const { unit } = this;
    const [cx, cy] = [(width - inset) / 2, height / 2];
    if (this.direction.kind === 'wheel') {
      const { drops, radius } = FLOWER;
      for (let k = 0; k < drops; k++) {
        const a = (2 * Math.PI * k) / drops + Math.PI / 2;
        this.dropAt(cx + radius * unit * Math.cos(a), cy - radius * unit * Math.sin(a), SIZE, a);
      }
    } else this.dropAt(cx, cy, SIZE);
    // Begun while time stands still, the picture is that of the waves in full flower.
    if (!this.playing) {
      while (this.simulation!.time < FLOWERING) this.simulation!.step();
      this.time = this.simulation!.time;
    }
    this.stage.invalidate();
  }

  /** A drop at a CSS pixel position, in the direction chosen, or that given round the wheel. */
  private dropAt(x: number, y: number, size: number, angle?: number): void {
    const { simulation, model, direction } = this;
    if (!simulation || !model) return;
    const { margin } = simulation.grid;
    let along: number[];
    if (direction.kind === 'wheel') {
      const a = angle ?? (this.turned += GOLDEN);
      const [e, f] = model.wheel;
      // The plane of A₁ is a line: drops go one way and the other in turn.
      const flat = !model.plane[1].some((c) => c);
      this.count++;
      const [c, s] = flat ? [this.count % 2 ? 1 : -1, 0] : [Math.cos(a), Math.sin(a)];
      along = e.map((u, i) => c * u + s * f[i]);
    } else {
      const list = direction.kind === 'root' ? model.roots : model.modes;
      along = list[Math.min(direction.index, list.length - 1)];
    }
    simulation.drop({
      x: margin + x / this.pixels,
      y: margin + (this.stage.height - y) / this.pixels,
      size,
      direction: along,
    });
    // Time stands still: the drop is there at once.
    if (!this.playing && simulation.time) simulation.form();
    this.stage.invalidate();
  }

  private draw(): boolean {
    const { simulation, stage } = this;
    if (!simulation) return false;
    this.advance(simulation);
    simulation.show(1 - (simulation.time - this.time) / simulation.dt);
    const u = this.shade.material.uniforms;
    [u.uSeen.value, u.uSizes.value] = simulation.seen.textures;
    const { grid } = simulation;
    u.uOrigin.value.set(grid.margin, grid.margin);
    u.uPerPixel.value = 1 / (this.pixels * stage.pixelRatio);
    u.uCell.value = grid.cell;
    stage.renderer.clear();
    this.shade.render(stage.renderer, null);
    const told = Math.floor(10 * this.time);
    if (told !== this.told) {
      this.told = told;
      this.onTime(this.time);
    }
    return this.playing;
  }

  /** Steps up to the time due. A machine that cannot keep up slows the waves, not the picture. */
  private advance(simulation: Simulation): void {
    const now = performance.now();
    if (this.playing && this.last) {
      const passed = Math.min(now - this.last, 100);
      this.gap += 0.1 * (passed - this.gap);
      if (this.gap > 24 && this.steps > 1) [this.steps, this.gap] = [this.steps - 1, 16];
      this.time += (this.speed * Math.min(passed, 34)) / 1000;
    }
    this.last = now;
    let left = this.steps;
    while (simulation.time < this.time && left-- > 0) simulation.step();
    this.time = Math.min(this.time, simulation.time);
  }

  private down = (e: PointerEvent): void => {
    if (e.button) return;
    this.stage.canvas.setPointerCapture(e.pointerId);
    this.drawing = this.point(e);
    this.dropAt(this.drawing.x, this.drawing.y, SIZE);
  };

  private move = (e: PointerEvent): void => {
    if (!this.drawing) return;
    const p = this.point(e);
    if (Math.hypot(p.x - this.drawing.x, p.y - this.drawing.y) < TRAIL.apart * this.unit) return;
    this.drawing = p;
    this.dropAt(p.x, p.y, TRAIL.size);
  };

  private up = (): void => {
    this.drawing = null;
  };

  private point(e: PointerEvent) {
    const rect = this.stage.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
}

const fits = (a: Grid, b: Grid) => a.columns === b.columns && a.rows === b.rows;
