/** Small root systems worked out in the page, by reflecting coefficient vectors over the simple roots. */

/** s_i(β) = β − ⟨β, α_i^∨⟩ α_i, with cartan[i][j] = ⟨α_j, α_i^∨⟩. */
export const reflect = (cartan: number[][], i: number, beta: number[]): number[] =>
  beta.map((c, j) => (j === i ? c - pairing(cartan, i, beta) : c));

/** ⟨β, α_i^∨⟩. */
export const pairing = (cartan: number[][], i: number, beta: number[]): number =>
  cartan[i].reduce((s, a, j) => s + a * beta[j], 0);

/** The images of the simple roots, step by step, until none is new or there are `most`. */
export function orbit(cartan: number[][], steps: number, most = 2000): number[][] {
  const found = new Map<string, number[]>();
  let last = cartan.map((_, i) => cartan.map((_, j) => Number(i === j)));
  last.forEach((b) => found.set(b.join(), b));
  for (let n = 0; n < steps && last.length && found.size < most; n++) {
    last = last.flatMap((b) =>
      cartan.flatMap((_, i) => {
        const image = reflect(cartan, i, b);
        if (found.has(image.join())) return [];
        found.set(image.join(), image);
        return [image];
      }),
    );
  }
  return [...found.values()];
}
