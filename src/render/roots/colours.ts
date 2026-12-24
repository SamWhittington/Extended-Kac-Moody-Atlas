import { Color } from 'three';
import type { RootScene } from '../../engine/api';
import { DEPTH_RAMP, ORBIT_COLOURS } from '../../theme';

export type Colouring = 'orbit' | 'depth';

const orbitRgb = ORBIT_COLOURS.map((c) => new Color(c));
const ramp = DEPTH_RAMP.map((c) => new Color(c));

function rampAt(t: number, out: Color): Color {
  const x = Math.min(Math.max(t, 0), 1) * (ramp.length - 1);
  const k = Math.min(Math.floor(x), ramp.length - 2);
  return out.copy(ramp[k]).lerp(ramp[k + 1], x - k);
}

/** Linear-space RGB per root. */
export function rootColours(scene: RootScene, colouring: Colouring): Float32Array {
  const out = new Float32Array(scene.count * 3);
  const maxDepth = scene.depth.reduce((m, d) => Math.max(m, d), 1);
  const c = new Color();
  for (let v = 0; v < scene.count; v++) {
    if (colouring === 'orbit') c.copy(orbitRgb[scene.orbit[v] % orbitRgb.length]);
    else rampAt(scene.depth[v] / maxDepth, c);
    out.set([c.r, c.g, c.b], 3 * v);
  }
  return out;
}

/**
 * Point sizes in CSS pixels: smaller as the picture gets denser; simple roots (depth 0) larger,
 * so that the generators stand out.
 */
export function rootSizes(scene: RootScene): Float32Array {
  const base = baseSize(scene.count);
  return Float32Array.from(scene.depth, (d) => (d === 0 ? base * 1.7 : base));
}

/** The size of a root in a picture of this many. */
export function baseSize(count: number): number {
  return Math.min(11, Math.max(2.6, 70 / Math.sqrt(Math.max(count, 1)) + 2));
}
