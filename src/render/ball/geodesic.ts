/**
 * Points along the geodesic of the Poincaré ball between two points of its boundary: the arc
 * of the circle through them orthogonal to the sphere, centred at (p + q)/(1 + p·q); a
 * diameter when they are opposite.
 */
export function geodesic(p: number[], q: number[], n: number): number[][] {
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const d = 1 + dot(p, q);
  if (d < 1e-6)
    return Array.from({ length: n + 1 }, (_, i) => p.map((x, k) => x + ((q[k] - x) * i) / n));
  const c = p.map((x, k) => (x + q[k]) / d);
  const [a, b] = [p.map((x, k) => x - c[k]), q.map((x, k) => x - c[k])];
  const r = Math.hypot(...a);
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (r * r))));
  const u = a.map((x) => x / r);
  const t = b.map((x, k) => x - dot(b, u) * u[k]);
  const v = t.map((x) => x / Math.hypot(...t));
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (angle * i) / n;
    return c.map((x, k) => x + r * (Math.cos(s) * u[k] + Math.sin(s) * v[k]));
  });
}
