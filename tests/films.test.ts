import { describe as group, expect, it } from 'vitest';
import type { AlgebraSpec, Films, Subgroup } from '../src/engine/api';
import { createEngine } from '../src/engine';
import { descent } from '../src/engine/roots/orbits';
import { mul, type Mat, type Vec } from '../src/math/forms';
import { glide, Place } from '../src/render/films/motion';
import { newton } from '../src/render/films/newton';
import { cellsBeside, trace, wallsAt, type Met } from '../src/render/films/trace';
import { FAMILIES, MAX_EXT, parseSpec, rankRange, specName, twists } from '../src/spec';
import { coxeterSymbol } from '../src/ui/views/coxeterSymbol';
import { describeFilms, rootOfFilm } from '../src/ui/views/films/text';

const engine = createEngine();
const spec = (name: string): AlgebraSpec => parseSpec(name)!;
const dot = (a: ArrayLike<number>, b: ArrayLike<number>) =>
  Array.from(a).reduce((s, x, i) => s + x * b[i], 0);
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);

type Group = Pick<Subgroup, 'roots' | 'cartan' | 'orbits'>;

/** The group of the view: from the list, by its symbol or the first, or all the simple roots. */
function groupOf(s: AlgebraSpec, symbol?: string): Group {
  const list = engine.honeycombs(s);
  const found = symbol ? list.find((g) => coxeterSymbol(g.cartan) === symbol) : list[0];
  if (found) return found;
  const { cartan, orbits } = engine.describe(s);
  return { cartan, orbits, roots: cartan.map((_, i) => cartan.map((_, j) => (i === j ? 1 : 0))) };
}

function show(name: string, { symbol, walls = 0 }: { symbol?: string; walls?: number } = {}) {
  const g = groupOf(spec(name), symbol);
  return { g, f: engine.films(spec(name), g.roots, { walls }) };
}

const KAPPA = { hyperbolic: 1, spherical: -1, euclidean: 0 };
const homeOf = (f: Films): Mat => [0, 1, 2, 3].map((i) => f.home.slice(4 * i, 4 * i + 4));

group('the arrangement of the mirrors of a finite group', () => {
  it.each([
    ['A1', [1]],
    ['A2', [1, 2]],
    ['G2', [1, 5]],
    ['A3', [1, 2, 3]],
    ['B3', [1, 3, 5]],
    ['A4', [1, 2, 3, 4]],
    ['B4', [1, 3, 5, 7]],
    ['D4', [1, 3, 3, 5]],
    ['F4', [1, 5, 7, 11]],
  ] as [string, number[]][])(
    '%s has as many mirrors as the exponents %j say',
    (name, exponents) => {
      const { mirrors, axes } = show(name).f.arrangement!;
      // The Poincaré polynomial of the arrangement is ∏ (1 + mᵢ t) (Orlik and Solomon): its linear
      // coefficient counts the mirrors, the next one the axes, each m − 1 times.
      expect(mirrors).toBe(sum(exponents));
      const pairs = exponents.flatMap((a, i) => exponents.slice(i + 1).map((b) => a * b));
      expect(sum(axes.map(({ m, count }) => (m - 1) * count))).toBe(sum(pairs));
      // Any two mirrors meet in one axis.
      expect(sum(axes.map(({ m, count }) => (count * m * (m - 1)) / 2))).toBe(
        (mirrors * (mirrors - 1)) / 2,
      );
    },
  );

  it('F4: 18 axes of order 4, 32 of order 3 and 72 of order 2', () => {
    expect(show('F4').f.arrangement).toEqual({
      mirrors: 24,
      axes: [
        { m: 4, count: 18 },
        { m: 3, count: 32 },
        { m: 2, count: 72 },
      ],
    });
  });

  it.each([
    ['A4', 120],
    ['D4', 192],
    ['B4', 384],
    ['F4', 1152],
    ['B3', 48],
    ['G2', 12],
  ])('%s has %i chambers', (name, order) => expect(show(name).f.order).toBe(order));
});

group('foams', () => {
  /** Cells, faces, edges and corners: Coxeter, Regular Polytopes, Table I. */
  it.each([
    ['A4', '[3, 3, 3]', 0, [5, 10, 10, 5], 'The standard quadruple bubble'],
    ['B4', '[3, 3, 4]', 0, [8, 24, 32, 16], '{4, 3, 3}, the tesseract'],
    ['B4', '[3, 3, 4]', 3, [16, 32, 24, 8], '{3, 3, 4}, the 16-cell'],
    ['D4', '{2, 2, 2, 3, 3, 3}', 0, [8, 24, 32, 16], '{4, 3, 3}, the tesseract'],
    ['F4', '[3, 4, 3]', 0, [24, 96, 96, 24], '{3, 4, 3}, the 24-cell'],
  ])('%s %s, wall %i: the cells of a regular polytope', (name, symbol, wall, counts, title) => {
    const { g, f } = show(name, { symbol, walls: 1 << wall });
    const { cells, faces, edges, corners } = f.foam!.counts!;
    expect([cells, faces, edges, corners]).toEqual(counts);
    expect(cells - faces + edges - corners).toBe(0);
    expect(describeFilms(f, g).join('\n')).toContain(title);
  });

  it('A1, A2 and A3 are the single, the double and the triple bubble', () => {
    const names = ['single', 'double', 'triple'];
    [
      [2, 1, 0, 0],
      [3, 3, 1, 0],
      [4, 6, 4, 2],
    ].forEach((counts, r) => {
      const { g, f } = show(`A${r + 1}`);
      const { cells, faces, edges, corners } = f.foam!.counts!;
      expect([cells, faces, edges, corners]).toEqual(counts);
      expect(describeFilms(f, g)[1]).toBe(
        `The standard ${names[r]} bubble: ${r + 1} bubble${r ? 's' : ''} and the space outside`,
      );
    });
  });

  /** The sphere c · X = 0 of a covector in the stereographic picture: its centre and radius. */
  const sphere = (c: Vec) => ({
    centre: c.slice(1).map((x) => x / c[0]),
    radius: Math.hypot(1, ...c.slice(1).map((x) => x / c[0])),
  });

  it.each(['A1', 'A2', 'A3', 'A4'])(
    '%s: equal outer spheres as far apart as their radius, which so meet at 120°',
    (name) => {
      const { f } = show(name);
      // The outer films are those between the cell outside and the others: the mirrors of the wall k
      // that pass nearest to the point opposite to the middle, as large spheres about the picture.
      const k = Math.log2(f.walls);
      const home = homeOf(f);
      const seen = new Map<string, ReturnType<typeof sphere>>();
      const queue = [wallsAt(f, home).slice(0, f.size)];
      const known = new Set<string>();
      for (const w of queue) {
        const s = sphere(w[k]);
        if (Math.abs(w[k][0]) > 1e-9)
          seen.set(s.centre.map((x) => Math.round(1e6 * x) + 0).join(), s);
        for (let i = 0; i < f.size; i++) {
          const next = w.map((c, j) => {
            const cos = dot(
              f.covectors.subarray(4 * i, 4 * i + 4),
              f.vectors.subarray(4 * j, 4 * j + 4),
            );
            return c.map((x, a) => x - 2 * cos * w[i][a]);
          });
          const key = next.map((c) => c.map((x) => x.toFixed(5)).join()).join(';');
          if (!known.has(key)) queue.push(next);
          known.add(key);
        }
      }
      const spheres = [...seen.values()];
      expect(spheres).toHaveLength(f.size);
      const { radius } = spheres[0];
      spheres.forEach((s, i) => {
        expect(s.radius).toBeCloseTo(radius, 9);
        for (const t of spheres.slice(i + 1))
          expect(Math.hypot(...s.centre.map((x, a) => x - t.centre[a]))).toBeCloseTo(radius, 9);
      });
      // The picture is as large as the farthest point of a sphere from the middle.
      expect(f.extent).toBeCloseTo(radius + Math.hypot(...spheres[0].centre), 6);
    },
  );

  it.each([
    ['G2+1', '[3, 3, 6]', '{6, 3, 3}, the hexagonal tiling honeycomb', [3], true],
    ['C3+0', '[4, 3, 4]', '{4, 3, 4}, the cubic honeycomb', [4], false],
    ['C2+1', '[3, 4, 4]', '{4, 4, 3}, the square tiling honeycomb', [3], false],
  ] as const)('%s %s opens on %s', (name, symbol, title, sheets, tetrahedral) => {
    const { g, f } = show(name, { symbol });
    expect(f.foam).toMatchObject({ sheets, tetrahedral, counts: null });
    expect(describeFilms(f, g).join('\n')).toContain(title);
  });

  it('says when Plateau’s laws hold: three films at 120°, and edges as in a tetrahedron', () => {
    const law = (name: string, symbol?: string) => {
      const { g, f } = show(name, { symbol });
      return describeFilms(f, g).some((line) => line.endsWith('Plateau’s laws'));
    };
    for (const name of ['A2', 'A3', 'A4', 'D4', 'B4', 'E8', 'A2+0', 'G2+1', 'E8+1'])
      expect(law(name), name).toBe(true);
    // All corners lie at infinity.
    expect(law('A2+1', '{3, 3, 3, 3, 3, 3}')).toBe(true);
    // Four at an edge; eight edges at a corner of the 24-cell and at some of a rhombic
    // dodecahedron; no edge at all.
    for (const name of ['B2', 'C3+0', 'F4', 'A3+0', 'A1', 'A1+0'])
      expect(law(name), name).toBe(false);
  });

  it('in a flat foam knows the cells beside a film', () => {
    const { f } = show('C3+0');
    const k = Math.log2(f.walls);
    const walls = wallsAt(f, homeOf(f));
    // The middle is the centre of a cube, and that of the next is twice as far as the wall between.
    const [here, there] = cellsBeside(walls, k);
    expect(here).toBeCloseTo(0, 9);
    expect(there).toBeCloseTo(2 * Math.abs(walls[k][0]), 9);
  });
});

group('the film under the pointer', () => {
  /** What the line of sight through a point of the picture meets first, as far as `end`. */
  function look(f: Films, pose: Mat, x: Vec, d: Vec, end: number): Met | null {
    const size = Math.hypot(...d);
    const u = d.map((c) => c / size);
    const p = dot(x, u);
    const foot = x.map((c, i) => c - p * u[i]);
    return trace(f, pose, { x: foot, d: u }, KAPPA[f.geometry], end, () => 1);
  }

  /** The covector of the mirror of a combination of the generating roots, in model coordinates. */
  function mirrorOf(g: Group, f: Films, met: Met, before: number[] = []): Vec {
    const c = g.roots.map((_, i) => (i === met.wall ? 1 : 0));
    for (const i of [...before, ...met.word].reverse()) c[i] -= dot(g.cartan[i], c);
    // The covectors belong to unit vectors: the lengths of the roots, up to a common factor.
    const length = [1];
    const queue = [0];
    for (const i of queue)
      g.cartan[i].forEach((a, j) => {
        if (a === 0 || length[j] !== undefined) return;
        length[j] = length[i] * Math.sqrt(a / g.cartan[j][i]);
        queue.push(j);
      });
    return [0, 1, 2, 3].map((k) => sum(c.map((x, i) => x * length[i] * f.covectors[4 * i + k])));
  }

  const parallel = (a: Vec, b: Vec) => {
    const [x, y] = [Math.hypot(...a), Math.hypot(...b)];
    return Math.abs(Math.abs(dot(a, b)) / (x * y) - 1);
  };

  it.each(['A2', 'A4', 'E8', 'F4', 'A3+0', 'A2+0', 'G2+1', 'C2+1', 'A1+1', 'E8+1'])(
    '%s: is on the mirror of a real root, wherever the picture has moved to',
    (name) => {
      const { g, f } = show(name);
      const cartan = engine.describe(spec(name)).cartan;
      const place = new Place(f);
      const flat = f.geometry === 'euclidean';
      const scale = flat ? f.extent : 1;
      const end = f.geometry === 'hyperbolic' ? 0.9 : f.extent;
      // The same movements without going back to the fundamental chamber.
      let free = homeOf(f);
      let met = 0;
      for (let n = 0; n < 14; n++) {
        const angle = 2.4 * n;
        const x = [0.23 * Math.cos(angle), 0.31 * Math.sin(angle), 0.1].map((c) => c * scale);
        const film = look(f, place.pose, x, [0.2, -0.3, -1], end);
        if (film) {
          met++;
          const root = rootOfFilm(g, [...place.word, ...film.word], film.wall)!;
          expect(() => descent(cartan, root)).not.toThrow();
          const c = mirrorOf(g, f, film, place.word);
          const half = flat ? 0.5 : 1;
          const seen = free[0].map((_, j) => (j ? half : 1) * sum(c.map((y, i) => y * free[i][j])));
          expect(parallel(seen, film.mirror)).toBeLessThan(1e-9);
        }
        const step = [0.21, -0.13, 0.17].map((c) => c * scale);
        place.move(step);
        free = mul(
          free,
          glide(
            place.curvature,
            step.map((c, k) => (flat && k + 1 >= f.size ? 0 : -c)),
          ),
        );
      }
      expect(met).toBeGreaterThan(2);
    },
  );
});

group('the colours of thin films', () => {
  const [r, g, b] = [0, 1, 2];
  it('follow Newton’s series: black, white, the purple of the first order and of the second', () => {
    expect(newton(0)).toEqual([0, 0, 0]);
    // Half a wave of green: nearly white.
    const white = newton(260);
    expect(Math.min(...white)).toBeGreaterThan(0.75);
    // The sensitive tints at a path of one wave of green, 551 nm, and of two, 1101 nm.
    for (const path of [551, 1101]) {
      const c = newton(path);
      expect(c[g]).toBeLessThan(0.5 * c[r]);
      expect(c[g]).toBeLessThan(0.5 * c[b]);
    }
    // Between them blue, then green, then yellow.
    expect(newton(650)[b]).toBeGreaterThan(2 * newton(650)[r]);
    expect(newton(760)[g]).toBeGreaterThan(newton(760)[r]);
    expect(newton(920)[b]).toBeLessThan(0.4 * newton(920)[g]);
  });

  it('fade to white where many waves fit into the path', () => {
    const c = newton(20_000);
    expect(Math.max(...c) - Math.min(...c)).toBeLessThan(0.12);
  });
});

/** As in catalogue.test.ts. */
const CATALOGUE: AlgebraSpec[] = FAMILIES.flatMap((family) => [
  ...[...new Set(rankRange(family))].flatMap((rank) =>
    [null, 0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext })),
  ),
  ...twists(family).flatMap((twist) =>
    [...new Set(rankRange(family, twist))].flatMap((rank) =>
      [0, 1, 2, MAX_EXT].map((ext) => ({ family, rank, ext, twist })),
    ),
  ),
]);

it.each(CATALOGUE.map((s) => [specName(s), s] as const))('%s has films', (_, s) => {
  const list: Group[] = engine.honeycombs(s);
  for (const g of list.length ? list : [groupOf(s)]) {
    const all = 2 ** g.roots.length - 1;
    for (const walls of [0, all, ...g.roots.map((_, i) => 1 << i)]) {
      const f = engine.films(s, g.roots, { walls });
      expect([...f.covectors, ...f.vectors, ...f.home, f.extent].every(Number.isFinite)).toBe(true);
      expect(f.extent).toBeGreaterThan(0);
      expect(f.walls).toBeGreaterThan(0);
      expect(describeFilms(f, g).every((line) => !/undefined|NaN|null/.test(line))).toBe(true);
      // The middle of the picture lies in the space, and its frame is orthonormal there.
      const home = homeOf(f);
      const kappa = KAPPA[f.geometry];
      const eta = [-kappa, 1, 1, 1];
      if (kappa)
        for (let a = 0; a < 4; a++)
          for (let b = 0; b < 4; b++)
            expect(sum(eta.map((e, i) => e * home[i][a] * home[i][b]))).toBeCloseTo(
              a === b ? eta[a] : 0,
              6,
            );
    }
  }
});
