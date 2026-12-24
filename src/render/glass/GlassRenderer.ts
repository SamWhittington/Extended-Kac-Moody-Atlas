import {
  Color,
  DataTexture,
  FloatType,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector3,
} from 'three';
import type { Automaton, DiskScene } from '../../engine/api';
import { vertexShader } from '../disk/folding';
import type { Point } from '../disk/gestures';
import { PlaneView, planeUniforms } from '../disk/PlaneView';
import { glassShader, MAX_PATH, MAX_SMALL } from './shader';

/** What the colour of a pane tells: its state, its cone type, or the region it lies in. */
export type Colouring = 'state' | 'cone' | 'region';

/** The pane under the pointer: a reduced word for its chamber, and its state. */
export interface Pane {
  word: number[];
  state: number;
}

/** A pane lights up, or goes dark, in this time (ms). */
const LIGHT_MS = 220;
/** The largest size of a covector handed to the shader. */
const FAR = 1e3;
/** The states of small roots are looked up by their bits, 256 to a row. */
const ROW = 256;

/** The state after a reduced word. */
const run = (automaton: Automaton, word: number[]) =>
  word.reduce((state, s) => automaton.next[3 * state + s], 0);

/** The chambers of a rank-3 group as a window of coloured glass. */
export class GlassRenderer {
  private readonly material = new ShaderMaterial({
    vertexShader,
    fragmentShader: glassShader,
    transparent: true,
    depthTest: false,
    uniforms: {
      ...planeUniforms(),
      uPath: { value: new Array<number>(MAX_PATH).fill(0) },
      uStates: { value: new Array<number>(MAX_PATH + 1).fill(0) },
      uPathLength: { value: 0 },
      uNext: { value: null },
      uMoved: { value: Array.from({ length: MAX_SMALL }, () => new Vector3()) },
      uSmallCount: { value: 0 },
      uPanes: { value: null },
      uPicked: { value: 0 },
      uRegions: { value: 0 },
      uDepth: { value: 1 },
      uAverage: { value: new Vector3() },
    },
  });
  private readonly plane: PlaneView;
  private automaton: Automaton | null = null;
  private colouring: Colouring = 'state';
  private colours: string[] = [];
  /** The states picked out, and since when. */
  private picked: Set<number> | null = null;
  private changed = 0;
  private hovered = '';

  constructor(
    host: HTMLElement,
    private readonly onHover: (pane: Pane | null) => void,
    /** A pane was tapped: its state; or null when the view is reset. */
    private readonly onPick: (state: number | null) => void,
  ) {
    this.plane = new PlaneView(
      host,
      this.material,
      {
        draw: () => this.draw(),
        tap: (at) => {
          const pane = this.paneAt(at);
          if (pane) this.onPick(pane.state);
        },
        reset: () => this.onPick(null),
      },
      { adaptive: true },
    );
    this.plane.stage.canvas.addEventListener('pointermove', this.hover);
    this.plane.stage.canvas.addEventListener('pointerleave', this.unhover);
  }

  /** Show a group and its automaton. */
  show(disk: DiskScene, automaton: Automaton): void {
    this.automaton = automaton;
    // The triangles of the Euclidean plane are all alike: show fewer, larger.
    this.plane.show(disk, { zoom: disk.geometry === 'euclidean' ? 1.7 : 1 });
    const u = this.material.uniforms;
    u.uDepth.value = Math.min(disk.covectors[0], disk.covectors[3], disk.covectors[6]);
    u.uSmallCount.value = automaton.covectors.length / 3;
    const { next, states } = automaton;
    const table = Float32Array.from(
      Array.from(states).flatMap((bits, k) => [...next.subarray(3 * k, 3 * k + 3), bits]),
    );
    u.uNext.value?.dispose();
    u.uNext.value = new DataTexture(table, states.length, 1, RGBAFormat, FloatType);
    u.uNext.value.needsUpdate = true;
    this.unhover();
    this.plane.stage.recalibrate();
  }

  /** A colour for each state, and what it stands for. */
  setColours(colours: string[], colouring: Colouring): void {
    this.colours = colours;
    this.colouring = colouring;
    this.material.uniforms.uRegions.value = colouring === 'region' ? 1 : 0;
    this.paint();
  }

  /** Light the panes of these states and dim the others, or none. */
  pick(states: Set<number> | null): void {
    // The last ones stay lit while the window brightens again.
    const before = this.picked;
    this.picked = states;
    if ((before === null) !== (states === null)) this.changed = performance.now();
    if (states) this.paint();
    this.plane.stage.invalidate();
  }

  dispose(): void {
    this.plane.stage.canvas.removeEventListener('pointermove', this.hover);
    this.plane.stage.canvas.removeEventListener('pointerleave', this.unhover);
    this.material.uniforms.uPanes.value?.dispose();
    this.material.uniforms.uNext.value?.dispose();
    this.plane.dispose();
  }

  /** Write the colours into the texture the shader looks a set of small roots up in. */
  private paint(): void {
    const { automaton, colours, picked } = this;
    if (!automaton || colours.length !== automaton.states.length) return;
    const rows = Math.max(1, Math.ceil(2 ** (automaton.covectors.length / 3) / ROW));
    const data = new Uint8Array(4 * ROW * rows);
    const mean = [0, 0, 0];
    automaton.states.forEach((bits, k) => {
      const c = new Color(colours[k]).getHex();
      const rgb = [(c >> 16) & 255, (c >> 8) & 255, c & 255];
      data.set([...rgb, picked?.has(k) ? 255 : 0], 4 * bits);
      rgb.forEach((x, i) => (mean[i] += x / 255 / colours.length));
    });
    const texture = new DataTexture(data, ROW, rows, RGBAFormat, UnsignedByteType);
    texture.needsUpdate = true;
    const u = this.material.uniforms;
    u.uPanes.value?.dispose();
    u.uPanes.value = texture;
    u.uAverage.value.fromArray(mean).multiplyScalar(0.62);
    this.plane.stage.invalidate();
  }

  private draw(): boolean {
    const { automaton } = this;
    const { nav } = this.plane;
    const u = this.material.uniforms;
    if (!automaton || !nav || !u.uPanes.value) return false;
    const gliding = this.plane.update();
    const { path, chamber } = nav;
    if (this.colouring === 'region') {
      for (let i = 0; i < u.uSmallCount.value; i++) {
        const c = automaton.covectors.subarray(3 * i, 3 * i + 3);
        const moved = [0, 1, 2].map(
          (b) => c[0] * chamber[0][b] + c[1] * chamber[1][b] + c[2] * chamber[2][b],
        );
        // Of a mirror far away only the side matters: keep its numbers within range.
        const scale = Math.min(1, FAR / Math.hypot(...moved));
        u.uMoved.value[i].fromArray(moved).multiplyScalar(scale);
      }
    } else {
      const from = Math.max(0, path.length - MAX_PATH);
      u.uPathLength.value = path.length - from;
      let state = run(automaton, path.slice(0, from));
      u.uStates.value[0] = state;
      path.slice(from).forEach((s, k) => {
        state = automaton.next[3 * state + s];
        u.uPath.value[k] = s;
        u.uStates.value[k + 1] = state;
      });
    }
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const part = still ? 1 : Math.min(1, (performance.now() - this.changed) / LIGHT_MS);
    u.uPicked.value = this.picked ? part : 1 - part;
    this.plane.render();
    return gliding || part < 1;
  }

  /** The pane shown at a point of the screen, or null outside the window. */
  private paneAt(at: Point): Pane | null {
    const { automaton } = this;
    const { nav } = this.plane;
    if (!automaton || !nav) return null;
    const z = this.plane.toDisk(at);
    if (this.material.uniforms.uGeometry.value !== 1 && Math.hypot(...z) > 0.995) return null;
    const { word } = nav.locate(z);
    // The small mirrors between the chamber wC and C are those of the state of w⁻¹.
    const read = this.colouring === 'region' ? [...word].reverse() : word;
    return { word, state: run(automaton, read) };
  }

  private hover = (e: PointerEvent): void => {
    if (e.buttons) return;
    const rect = this.plane.stage.canvas.getBoundingClientRect();
    const pane = this.paneAt({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    const key = pane ? pane.word.join() + '/' + pane.state : 'none';
    if (key === this.hovered) return;
    this.hovered = key;
    this.onHover(pane);
  };

  private unhover = (): void => {
    this.hovered = '';
    this.onHover(null);
  };
}
