/** The positive roots of a symmetrisable Kac–Moody algebra of rank 3, with their multiplicities. */
export interface Multiplicities {
  /** count × 3: coefficients in the simple roots, by increasing height. */
  coords: Int32Array;
  mult: Float64Array;
  /** Every root up to this height is listed. */
  height: number;
}

/**
 * Multiplicities beyond this are left out: the recursion runs in floating point, whose fifteen
 * digits must hold them. Up to here its rounding error stays far below a half.
 */
const MAX_MULT = 1e13;

/**
 * Peterson's recursion (Kac, Exercise 11.11): with c(β) = Σ_{k | β} mult(β/k)/k,
 *
 *   (β, β − 2ρ) c(β) = Σ_{β' + β'' = β} (β', β'') c(β') c(β''),
 *
 * height by height from c(α_i) = 1. `gram` is any positive multiple of the invariant form on the
 * simple roots. No root is longer than the longest simple root, and a β with (β, β) = 2(ρ, β) that
 * is not simple is not a root: there c(β) comes from the smaller roots it is a multiple of.
 *
 * Stops at `maxHeight`, or before the height at which there would be more than `maxRoots`.
 */
export function multiplicities(
  gram: number[][],
  { maxHeight, maxRoots }: { maxHeight: number; maxRoots: number },
): Multiplicities {
  const n = maxHeight + 1;
  const at = (a: number, b: number, c: number) => (a * n + b) * n + c;
  const c = new Float64Array(n * n * n);
  const mult = new Float64Array(n * n * n);
  const coords: number[] = [];
  const found: number[] = [];
  const [[g00, g01, g02], [, g11, g12], [, , g22]] = gram;
  const longest = Math.max(g00, g11, g22);
  let height = 0;
  for (let h = 1; h <= maxHeight; h++) {
    const start = found.length;
    let largest = 0;
    for (let x = h; x >= 0; x--) {
      for (let y = h - x; y >= 0; y--) {
        const z = h - x - y;
        // (α_i, β), so that (β', β'') = (β', β) − (β', β').
        const [b0, b1, b2] = [
          g00 * x + g01 * y + g02 * z,
          g01 * x + g11 * y + g12 * z,
          g02 * x + g12 * y + g22 * z,
        ];
        const norm = b0 * x + b1 * y + b2 * z;
        const denominator = norm - (g00 * x + g11 * y + g22 * z);
        let multiples = 0;
        for (let k = 2; k <= h; k++) {
          if (x % k || y % k || z % k) continue;
          multiples += mult[at(x / k, y / k, z / k)] / k;
        }
        let value = multiples;
        if (h === 1) value = 1;
        else if (norm <= longest && denominator !== 0) {
          let sum = 0;
          for (let i = 0; i <= x; i++) {
            for (let j = 0; j <= y; j++) {
              const row = at(i, j, 0);
              const opposite = at(x - i, y - j, z);
              const linear = b0 * i + b1 * j - (g00 * i * i + 2 * g01 * i * j + g11 * j * j);
              const slope = b2 - 2 * (g02 * i + g12 * j);
              for (let k = 0; k <= z; k++) {
                const left = c[row + k];
                if (left === 0) continue;
                sum += (linear + (slope - g22 * k) * k) * left * c[opposite - k];
              }
            }
          }
          value = sum / denominator;
        }
        const m = Math.round(value - multiples);
        c[at(x, y, z)] = m + multiples;
        if (m <= 0) continue;
        mult[at(x, y, z)] = m;
        coords.push(x, y, z);
        found.push(m);
        if (m > largest) largest = m;
      }
    }
    // Finite types run out of roots.
    if (found.length === start) return result(maxHeight);
    if (found.length > maxRoots || largest > MAX_MULT) {
      found.length = start;
      coords.length = 3 * start;
      return result(height);
    }
    height = h;
  }
  return result(height);

  function result(upTo: number): Multiplicities {
    return { coords: Int32Array.from(coords), mult: Float64Array.from(found), height: upTo };
  }
}
