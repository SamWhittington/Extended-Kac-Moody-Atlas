import {
  Data3DTexture,
  DataTexture,
  FloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGBAFormat,
  UnsignedByteType,
} from 'three';

/** The longest path difference in the table of colours (nm), and its length. */
export const LONGEST = 2600;
const STEPS = 1024;

/** One lobe of the fits below: height, centre and the widths on either side (nm). */
type Lobe = [number, number, number, number];

/**
 * The colour matching functions of the CIE standard observer of 1931, as sums of lobes (Wyman,
 * Sloan and Shirley, 2013).
 */
const OBSERVER: Lobe[][] = [
  [
    [1.056, 599.8, 37.9, 31.0],
    [0.362, 442.0, 16.0, 26.7],
    [-0.065, 501.1, 20.4, 26.2],
  ],
  [
    [0.821, 568.8, 46.9, 40.5],
    [0.286, 530.9, 16.3, 31.1],
  ],
  [
    [1.217, 437.0, 11.8, 36.0],
    [0.681, 459.0, 26.0, 13.8],
  ],
];
const TO_RGB = [
  [3.2406, -1.5372, -0.4986],
  [-0.9689, 1.8758, 0.0415],
  [0.0557, -0.204, 1.057],
];

const response = (lobes: Lobe[], nm: number) =>
  lobes.reduce((s, [h, at, below, above]) => {
    const t = (nm - at) / (nm < at ? below : above);
    return s + h * Math.exp(-0.5 * t * t);
  }, 0);

/**
 * The colour, in linear light, that a thin film reflects of white light, as a share of the most it
 * can: waves from its two faces differ in path by `path` nanometres, and by half a wave besides,
 * since only one of them is reflected at a denser medium. So a wave of length λ is reflected as
 * sin²(π path/λ): a vanishing film is black, and Newton's colours follow.
 */
export function newton(path: number): [number, number, number] {
  const sum = [0, 0, 0];
  const white = [0, 0, 0];
  for (let nm = 380; nm <= 760; nm += 5) {
    const share = Math.sin((Math.PI * path) / nm) ** 2;
    OBSERVER.forEach((lobes, k) => {
      const r = response(lobes, nm);
      sum[k] += share * r;
      white[k] += r;
    });
  }
  // Against the white of the screen, D65.
  const xyz = sum.map((s, k) => (s / white[k]) * [0.9505, 1, 1.089][k]);
  const rgb = TO_RGB.map((row) => row.reduce((s, x, k) => s + x * xyz[k], 0));
  return rgb.map((x) => Math.max(0, x)) as [number, number, number];
}

/** Newton's colours by the path difference from 0 to LONGEST. */
export function newtonTexture(): DataTexture {
  const texels = new Float32Array(4 * STEPS);
  for (let i = 0; i < STEPS; i++) texels.set([...newton((LONGEST * i) / (STEPS - 1)), 1], 4 * i);
  const texture = new DataTexture(texels, STEPS, 1, RGBAFormat, FloatType);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const SIDE = 32;

/** Four smooth random functions of space with period 1, between 0 and 1. */
export function swirlTexture(): Data3DTexture {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const waves = Array.from({ length: 4 }, () =>
    Array.from({ length: 14 }, () => ({
      k: [0, 1, 2].map(() => Math.round(5 * random() - 2.5)),
      at: 2 * Math.PI * random(),
    })),
  );
  const texels = new Uint8Array(4 * SIDE ** 3);
  let i = 0;
  for (let z = 0; z < SIDE; z++)
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++)
        for (const list of waves) {
          const v = list.reduce(
            (s, { k, at }) =>
              s +
              Math.cos((2 * Math.PI * (k[0] * x + k[1] * y + k[2] * z)) / SIDE + at) /
                (1 + Math.hypot(...k)),
            0,
          );
          texels[i++] = Math.round(255 * Math.min(1, Math.max(0, 0.5 + 0.17 * v)));
        }
  const texture = new Data3DTexture(texels, SIDE, SIDE, SIDE);
  texture.format = RGBAFormat;
  texture.type = UnsignedByteType;
  texture.wrapS = texture.wrapT = texture.wrapR = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
