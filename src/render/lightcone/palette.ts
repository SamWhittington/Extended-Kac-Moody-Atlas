/** Null roots, and the ramp of imaginary roots from multiplicity 1 to the largest shown. */
export const NULL_COLOUR = '#ffcf5c';
export const IMAGINARY_RAMP = ['#b3305c', '#ff7350', '#ffe2b8'] as const;

/** Red, green and blue of a colour, as the shaders blend them. */
export const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16) / 255,
  parseInt(hex.slice(3, 5), 16) / 255,
  parseInt(hex.slice(5, 7), 16) / 255,
];
