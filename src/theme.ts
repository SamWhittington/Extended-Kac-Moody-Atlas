/** Colours shared by the interface and the renderers. */
export const ORBIT_COLOURS = ['#5aa2ff', '#ff6b4a', '#34d399', '#f5c04a'] as const;

export const orbitColour = (orbit: number): string => ORBIT_COLOURS[orbit % ORBIT_COLOURS.length];

/**
 * Faces of the uniform tilings by m (as in Fig. 8 of the paper): squares, hexagons, octagons,
 * dodecagons; a second face type with the same m takes the second colour.
 */
export const FACE_COLOURS: Record<number, [string, string]> = {
  2: ['#e7c46a', '#d9a35b'],
  3: ['#6f9ed8', '#8c84d8'],
  4: ['#e08a8a', '#c978a8'],
  6: ['#66c2a0', '#5fa8d6'],
};

/** Perceptually even ramp for depth colouring (dark blue → teal → gold → coral). */
export const DEPTH_RAMP = ['#3b6fd8', '#2bb3c0', '#7ad48a', '#f2c94c', '#f2805a'] as const;

export const BACKGROUND = '#07090d';

/** Width that the control panel covers on the right of a stage as wide as this (CSS pixels). */
export const panelInset = (width: number): number => (width >= 680 ? 314 : 0);
