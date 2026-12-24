import { Color } from 'three';

/** Colours round the phase, from −½ turn through 0 (cream to gold) to ½ turn. */
export const PHASE_COLOURS = [
  '#14246b',
  '#3b6fd8',
  '#7fd6e0',
  '#fbf3da',
  '#f5b53d',
  '#e4502f',
  '#7a1546',
] as const;

/** The colour of a phase in turns, as the shader has it. */
export function phaseColour(phase: number): string {
  const n = PHASE_COLOURS.length;
  const u = (((phase + 0.5) % 1) + 1) % 1;
  const i = Math.min(Math.floor(u * n), n - 1);
  const f = u * n - i;
  // Mixed as displayed, not in linear light.
  const [a, b] = [new Color(), new Color()];
  a.setStyle(PHASE_COLOURS[i], '');
  b.setStyle(PHASE_COLOURS[(i + 1) % n], '');
  return `#${a.lerp(b, f * f * (3 - 2 * f)).getHexString('')}`;
}
