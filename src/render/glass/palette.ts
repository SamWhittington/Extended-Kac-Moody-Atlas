import { Color } from 'three';

/** The colours of the glass: deep, saturated, and far apart. */
const JEWELS = [
  '#1f4fd1',
  '#e0452f',
  '#f2b632',
  '#0f9d76',
  '#7b3fc4',
  '#e8762d',
  '#19a3c9',
  '#c42d6b',
  '#8fbf3a',
  '#2c2f8f',
  '#8c1c2f',
  '#5b8def',
  '#e58fb4',
  '#3f6b2a',
  '#8a5a2b',
];
/** The pane where every word begins, clear glass. */
const CLEAR = '#fff6e0';
/** Lighter and darker shades of the jewels, for when there are more states than jewels. */
const SHADES = [0, 0.1, -0.09, 0.18, 0.05, -0.045, 0.14, -0.13];
/** The least difference between two colours of a window, and between any and the clear pane. */
const APART = 0.045;
const FROM_CLEAR = 0.14;
/** Panes that touch and differ by this much are different enough. */
const CONTRAST = 0.27;

type Lab = [number, number, number];

/** OKLab, in which distances are differences as seen. */
export function oklab(hex: string): Lab {
  const { r, g, b } = new Color(hex); // linear
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function hex([L, a, b]: Lab): string {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const clip = (x: number) => Math.min(1, Math.max(0, x));
  return `#${new Color(
    clip(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clip(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clip(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ).getHexString()}`;
}

export const difference = (p: Lab, q: Lab) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** The jewels, then their shades, each clearly different from those before it. */
function supplyOf(): { colour: string; lab: Lab }[] {
  const supply: { colour: string; lab: Lab }[] = [];
  const clear = oklab(CLEAR);
  for (const shade of SHADES) {
    for (const jewel of JEWELS) {
      const [L, a, b] = oklab(jewel);
      const colour = hex([L + shade, a, b]);
      const lab = oklab(colour);
      if (difference(lab, clear) < FROM_CLEAR) continue;
      if (supply.every((other) => difference(lab, other.lab) >= APART))
        supply.push({ colour, lab });
    }
  }
  return supply;
}

const SUPPLY = supplyOf();

/**
 * A colour for each state of an automaton, no two alike, and those of panes that touch
 * well apart: `next` holds the three states that each leads to (−1 for none).
 */
export function palette(count: number, next: Int16Array): string[] {
  // Panes that touch across a lead are a letter apart; those on two sides of one pane are led to
  // from the same state, and may be a little more alike.
  const near = Array.from({ length: count }, () => new Map<number, number>());
  const join = (a: number, b: number, weight: number) => {
    if (a === b || (near[a].get(b) ?? Infinity) <= weight) return;
    near[a].set(b, weight);
    near[b].set(a, weight);
  };
  for (let k = 0; k < count; k++) {
    const on = [0, 1, 2].map((s) => next[3 * k + s]).filter((to) => to >= 0);
    for (const to of on) {
      join(k, to, 1);
      for (const other of on) join(to, other, 1.6);
    }
  }
  if (count > SUPPLY.length + 1) throw new RangeError('more states than colours');
  const labs = [oklab(CLEAR), ...SUPPLY.map((s) => s.lab)];
  // pick[k]: the colour of state k. The clear pane is the first state; the others start with the
  // jewels in their order, and change them only where two that touch are too much alike.
  const pick = Array.from(labs, (_, k) => k);
  const contrast = (k: number) => {
    let least = CONTRAST;
    for (const [n, weight] of near[k]) {
      least = Math.min(least, weight * difference(labs[pick[k]], labs[pick[n]]));
    }
    return least;
  };
  const swap = (i: number, j: number) => ([pick[i], pick[j]] = [pick[j], pick[i]]);
  for (let round = 0; round < 6 * count; round++) {
    // The state that stands out least takes the colour that makes the worst of both better.
    const scores = Array.from({ length: count }, (_, k) => contrast(k));
    const worst = scores.reduce((w, x, k) => (k && (!w || x < scores[w]) ? k : w), 0);
    if (!worst || scores[worst] >= CONTRAST) break;
    let best = 0;
    let most = scores[worst];
    for (let j = 1; j < labs.length; j++) {
      if (j === worst) continue;
      swap(worst, j);
      const both = Math.min(contrast(worst), j < count ? contrast(j) : CONTRAST);
      if (both > most + 1e-6) [best, most] = [j, both];
      swap(worst, j);
    }
    if (!best) break;
    swap(worst, best);
  }
  return pick.slice(0, count).map((k) => (k ? SUPPLY[k - 1].colour : CLEAR));
}
