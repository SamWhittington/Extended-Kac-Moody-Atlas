// The promotional clips: node scripts/promo/clips.mjs <out> [name...]
//
// Needs the built app served (npx vite preview --port 4173) and ffmpeg on the path.
import { encode, record } from './capture.mjs';

const sup = (s) => `<sup>${s}</sup>`;
const sub = (s) => `<sub>${s}</sub>`;

/** Ease in and out over t in [0, 1]. */
const ease = (t) => t * t * (3 - 2 * t);

/** Encoding of the planar root diagrams: larger, as their detail is fine and mostly still. */
const DENSE = { video: 1440, crf: 20, gif: 540, gifFps: 10, colours: 64 };
/** Encoding of pictures whose many fine lines all move, which compress badly. */
const TURNING = { crf: 23, gifFps: 10, colours: 96 };

const CLIPS = {
  // A flight through the tiling of the hyperbolic plane by a triangle group of G2+++.
  'disk-g2-flight': {
    hash: '#G2+2/disk?mode=tiling',
    async scene(s) {
      await s.caption(`G${sub(2)}${sup('+++')} · Poincaré disk`);
      await flight(s, 210);
    },
  },

  // The same through a compact tiling of F4+++, heading the other way.
  'disk-f4-flight': {
    hash: '#F4+2/disk?mode=tiling',
    async scene(s) {
      await s.caption(`F${sub(4)}${sup('+++')} · Poincaré disk`);
      await flight(s, 210, 2.6);
    },
  },

  // Across every mirror of W(E10) that crosses a hyperbolic plane.
  'disk-e10-flight': {
    ...TURNING,
    hash: '#E8+1/disk?all=true&depth=24',
    async scene(s) {
      await s.caption(`E${sub(10)} · Poincaré disk · mirrors of the Weyl group`);
      await flight(s, 240, 0.5, 6);
    },
  },

  // Mirrors of a rank-4 group of A1+++ on the sphere at infinity, growing as the ball turns.
  'ball-a1-growth': {
    ...TURNING,
    hash: '#A1+3/ball?depth=1',
    async scene(s) {
      await ballGrowth(s, '#A1+3/ball', `A${sub(1)}${sup('++++')}`, 22);
    },
  },

  'ball-e11-growth': {
    ...TURNING,
    hash: '#E8+2/ball?depth=1',
    async scene(s) {
      await ballGrowth(s, '#E8+2/ball', `E${sub(11)}`, 20);
    },
  },

  // The one tetrahedral group of G2++, as deep as the app goes.
  'ball-g2pp-deep': {
    ...TURNING,
    hash: '#G2+1/ball?depth=1',
    async scene(s) {
      await ballGrowth(s, '#G2+1/ball', `G${sub(2)}${sup('++')}`, 40, 150);
    },
  },

  'ball-g2-growth': {
    ...TURNING,
    hash: '#G2+2/ball?depth=1',
    async scene(s) {
      await ballGrowth(s, '#G2+2/ball', `G${sub(2)}${sup('+++')}`, 20);
    },
  },

  // The reflection graph of the real roots of A1+++, laid out in space and turning as it grows.
  'roots-a1-graph': {
    hash: '#A1+2/roots?layout=force&depth=3',
    async scene(s) {
      await closer(s, 900);
      for (let depth = 3; depth <= 14; depth++) {
        await s.hash(`#A1+2/roots?layout=force&depth=${depth}`);
        await s.settle(400);
        await s.caption(
          `A${sub(1)}${sup('+++')} · reflection graph of the real roots · depth ${depth}`,
        );
        for (let f = 0; f < 10; f++) await s.frame(1, TURN_MS);
      }
      for (let f = 0; f < 120; f++) await s.frame(1, TURN_MS);
    },
  },

  // The 240 roots of E8 and the edges of the Gosset polytope, in three of its eight dimensions.
  'roots-e8-3d': {
    hash: '#E8/roots?layout=coxeter3d&edges=nearest',
    ...TURNING,
    async scene(s) {
      await s.caption(`E${sub(8)} · 240 roots · the Gosset polytope 4${sub(21)}`);
      await closer(s, 400);
      for (let f = 0; f < 240; f++) await s.frame(1, TURN_MS);
    },
  },

  // E10 as the orbits of its simple roots under the Coxeter element, then into the centre.
  'roots-e10-nearest': {
    hash: '#E8+1/roots?edges=nearest',
    ...DENSE,
    async scene(s) {
      await gallery(s, [['#E8+1/roots?edges=nearest', `E${sub(10)}`]], ORBITS, 40);
      for (let f = 0; f < 120; f++) {
        await s.wheel(-9 * ease(Math.min(1, Math.min(f, 119 - f) / 25)), [450, 450]);
        await s.page.mouse.move(3, 3);
        await s.frame();
      }
      await s.frame(30);
    },
  },

  // The four planes in which the Coxeter element of E10 rotates.
  'roots-e10-planes': {
    hash: '#E8+1/roots?edges=nearest',
    ...DENSE,
    async scene(s) {
      const planes = [0, 1, 2, 3].map((k) => [
        `#E8+1/roots?edges=nearest&plane=${k}`,
        `E${sub(10)} · Coxeter plane ${k + 1} of 4`,
      ]);
      await gallery(s, planes, 'orbits of the simple roots', 50);
    },
  },

  // Up the tower of E8: the finite roots, then the extensions E8+n.
  'roots-e8-tower': {
    hash: '#E8/roots',
    ...DENSE,
    async scene(s) {
      const tower = [['#E8/roots?edges=nearest', `E${sub(8)}`]];
      for (let n = 1; n <= 6; n++)
        tower.push([
          `#E8+${n}/roots?edges=nearest`,
          n <= 2 ? `E${sub(8 + n + 1)} = ${extended('E', 8, n)}` : extended('E', 8, n),
        ]);
      await gallery(s, tower, 'real roots and nearest neighbours', 45);
    },
  },

  // The same picture across the families.
  'roots-extended-gallery': {
    hash: '#G2+1/roots?edges=nearest',
    ...DENSE,
    async scene(s) {
      const algebras = [
        ['G', 2, 1],
        ['G', 2, 2],
        ['C', 3, 1],
        ['F', 4, 1],
        ['F', 4, 2],
        ['D', 4, 2],
        ['E', 6, 2],
        ['E', 7, 2],
        ['A', 1, 3],
        ['B', 3, 2],
      ].map(([family, rank, n]) => [
        `#${family}${rank}+${n}/roots?edges=nearest`,
        extended(family, rank, n),
      ]);
      await gallery(s, algebras, ORBITS, 36);
    },
  },

  // The same pictures growing with the reflection depth: the orbits of the roots within it.
  ...Object.fromEntries(
    [
      ['e10', 'E', 8, 1],
      ['e11', 'E', 8, 2],
      ['e7', 'E', 7, 2],
      ['g2-1', 'G', 2, 1],
      ['g2-2', 'G', 2, 2],
      ['f4', 'F', 4, 2],
      ['c3', 'C', 3, 1],
      ['d4', 'D', 4, 2],
      ['a2', 'A', 2, 2],
    ].map(([key, family, rank, n]) => [
      `roots-depth-${key}`,
      {
        hash: `#${family}${rank}+${n}/roots?edges=nearest`,
        ...DENSE,
        scene: (s) =>
          depths(s, `#${family}${rank}+${n}/roots?edges=nearest`, extended(family, rank, n)),
      },
    ]),
  ),

  // Mirrors drawing themselves depth by depth, as the ball is turned: groups unlike those above.
  ...Object.fromEntries(
    [
      // The compact tetrahedron of C3++: no cusps, an even web in two colours.
      ['c3-compact', 'C3+1', 0, 14, extended('C', 3, 1)],
      // Three Weyl orbits meeting in the cusps of B2+++.
      ['b2-cusps', 'B2+2', 1, 16, extended('B', 2, 2)],
      ['b2-web', 'B2+2', 5, 12, extended('B', 2, 2)],
      // Groups of infinite volume: the mirrors leave discs of the sphere empty.
      ['a2-gasket', 'A2+2', 5, 15, extended('A', 2, 2)],
      ['a1-gasket', 'A1+3', 1, 24, extended('A', 1, 3)],
      ['c2-gasket', 'C2+2', 9, 18, extended('C', 2, 2)],
      ['g2-lattice', 'G2+1', 7, 11, extended('G', 2, 1)],
    ].map(([key, algebra, group, depth, name]) => [
      `ball-grow-${key}`,
      {
        ...TURNING,
        hash: `#${algebra}/ball?group=${group}&depth=1`,
        scene: (s) => ballGrow(s, `#${algebra}/ball?group=${group}`, name, depth),
      },
    ]),
  ),

  // The same pictures growing without a break: from the simple roots, along their orbits, then
  // the orbits of each reflection depth, every edge reaching across as its roots appear.
  ...Object.fromEntries(
    [
      ['e10', 'E', 8, 1],
      ['e11', 'E', 8, 2],
      ['e7', 'E', 7, 2],
      ['e6', 'E', 6, 2],
      ['g2-1', 'G', 2, 1],
      ['g2-2', 'G', 2, 2],
      ['f4-1', 'F', 4, 1],
      ['f4-2', 'F', 4, 2],
      ['c3', 'C', 3, 1],
      ['b3', 'B', 3, 2],
      ['d4', 'D', 4, 2],
      ['a2', 'A', 2, 2],
    ].map(([key, family, rank, n]) => [
      `roots-grow-${key}`,
      {
        hash: `#${family}${rank}+${n}/roots?edges=nearest`,
        ...DENSE,
        scene: (s) =>
          rootsGrow(s, `#${family}${rank}+${n}/roots?edges=nearest`, extended(family, rank, n)),
      },
    ]),
  ),

  // The cosmological billiard of AE3: the ball in the chamber, and its unfolding, a geodesic.
  'billiard-ae3': {
    hash: '#A1+1/billiard?angle=62',
    async scene(s) {
      await s.wheel(-300, [450, 330]);
      await billiard(s, '#A1+1/billiard?angle=63', `AE${sub(3)} · cosmological billiard`);
    },
  },

  'billiard-e10': {
    hash: '#E8+1/billiard?angle=62',
    async scene(s) {
      await s.wheel(-300, [450, 330]);
      await billiard(s, '#E8+1/billiard?angle=63', `E${sub(10)} · cosmological billiard`);
    },
  },

  // A compact table: a triangle of G2++, which the trajectory fills.
  'billiard-g2': {
    hash: '#G2+1/billiard?angle=62',
    async scene(s) {
      await s.wheel(-260, [450, 450]);
      await billiard(
        s,
        '#G2+1/billiard?angle=63',
        `G${sub(2)}${sup('++')} · cosmological billiard`,
      );
    },
  },
};

/** One run of the billiard, from the start to the horizon, where the app starts it again. */
async function billiard(s, hash, caption, frames = Number(process.env.FRAMES ?? 222)) {
  await s.caption(caption);
  // A change of direction starts the run afresh.
  await s.hash(hash);
  for (let f = 0; f < frames; f++) await s.frame();
}

/** The app's own spin is stepped faster: this much of the page's time in each frame. */
const SPIN_MS = 320;
/** The same for the root systems in space, which the app turns faster. */
const TURN_MS = 200;

/**
 * Bring a picture in space closer by this much of the wheel, then take the pointer off it, so
 * that no root is ringed as hovered while they turn beneath it. The wheel also sets the picture
 * drawing again after the page's clock was paused.
 */
async function closer(s, wheel) {
  await s.wheel(-wheel);
  await s.page.mouse.move(3, 3);
}

/** A flight across the disk: the speed eases in and out, and the heading turns slowly. */
async function flight(s, frames, from = 0.4, pace = 9) {
  for (let f = 0; f < frames; f++) {
    const speed = pace * Math.min(1, ease(Math.min(f, frames - 1 - f) / 30) + 0.02);
    const heading = from + (1.6 * f) / frames;
    await s.nudge(-speed * Math.cos(heading), speed * Math.sin(heading));
    await s.frame();
  }
}

async function ballGrowth(s, hash, name, maxDepth, turn = 110) {
  // Closer than the app opens, so that the sphere fills the frame.
  for (let k = 0; k < 4; k++) await s.wheel(-100);
  for (let depth = 1; depth <= maxDepth; depth++) {
    await s.hash(`${hash}?depth=${depth}`);
    // The app holds the depth back when the mirrors run past its budget, and says so.
    const limit = await s.page.evaluate(() => /(\d+) \(limit\)/.exec(document.body.innerText)?.[1]);
    if (limit) break;
    await s.caption(`${name} · Poincaré ball · reflection depth ${depth}`);
    for (let f = 0; f < 5; f++) await s.frame(1, SPIN_MS);
  }
  for (let f = 0; f < turn; f++) await s.frame(1, SPIN_MS);
}

/** The app's pace while a ball grows, as BallRenderer has it: a depth starts every DEPTH_MS. */
const DEPTH_MS = 420;
const DRAW_DEPTHS = 2.4;

/**
 * The mirrors of a ball drawing themselves up to `depth`, over `seconds`, while one long drag
 * turns the ball: the app's own damping makes the turn even. Then the whole picture, still
 * turning.
 */
async function ballGrow(s, hash, name, depth, seconds = 13, after = 110) {
  for (let k = 0; k < 4; k++) await s.wheel(-100);
  await s.hash(`${hash}&depth=${depth}`);
  await s.settle(600);
  // The app holds the depth back when the mirrors run past its budget, and says so.
  const limit = await s.page.evaluate(() => /(\d+) \(limit\)/.exec(document.body.innerText)?.[1]);
  const deepest = Number(limit ?? depth);
  // Switching the growth on starts it.
  await s.hash(`${hash}&depth=${depth}&grow=true`);
  const frames = Math.round(seconds * s.fps);
  const ms = ((deepest + DRAW_DEPTHS) * DEPTH_MS) / frames;
  const total = frames + after;
  const [from, to, y] = [0.1 * s.size, 0.9 * s.size, 0.56 * s.size];
  await s.page.mouse.move(from, y);
  await s.page.mouse.down();
  for (let f = 0; f < total; f++) {
    await s.page.mouse.move(from + ((to - from) * (f + 1)) / total, y - (40 * f) / total);
    const now = Math.min(deepest, Math.floor((f * ms) / DEPTH_MS));
    await s.caption(`${name} · Poincaré ball · reflection depth ${now}`);
    await s.frame(1, f < frames ? ms : 1000 / s.fps);
  }
  await s.page.mouse.up();
}

const ORBITS = 'orbits of the simple roots under the Coxeter element';

/** The deepest the panel's slider goes. */
const MAX_ORBIT_DEPTH = 12;

/**
 * A root diagram at each reflection depth that adds to it. A depth whose roots all lie on orbits
 * already drawn, or that the app holds back, leaves the picture as it was and is passed over.
 */
async function depths(s, hash, name) {
  await s.wheel(60);
  await s.page.mouse.move(3, 3);
  let roots = '';
  let shown = 0;
  for (let depth = 0; depth <= MAX_ORBIT_DEPTH; depth++) {
    await s.hash(depth ? `${hash}&orbitDepth=${depth}` : hash);
    await s.settle(500);
    const now = await s.page.evaluate(() => /([\d,]+) roots/.exec(document.body.innerText)?.[1]);
    if (!now || now === roots) continue;
    roots = now;
    shown++;
    await s.caption(
      `${name} · orbits of the roots within reflection depth ${depth} · ${now} roots`,
    );
    await s.frame(depth ? 26 : 40);
  }
  if (shown < 2) throw new Error(`${name} does not grow with the depth`);
  await s.frame(40);
}

/** The app's pace while a root diagram grows, as its renderer has it. */
const LEVEL_MS = 1100;
/** … and how long after the last level its last edges are drawn, in levels. */
const REACH = 0.3;

/**
 * A root diagram growing from its simple roots to the deepest the app draws, `seconds` for each
 * depth that adds to it, then held.
 */
async function rootsGrow(s, hash, name, seconds = 1.7) {
  await s.wheel(60);
  await s.page.mouse.move(3, 3);
  // The depths that add roots: the app passes over the others, and holds back those too many.
  const stages = [];
  for (let depth = 0; depth <= MAX_ORBIT_DEPTH; depth++) {
    await s.hash(depth ? `${hash}&orbitDepth=${depth}` : hash);
    await s.settle(400);
    const roots = await s.page.evaluate(() => /([\d,]+) roots/.exec(document.body.innerText)?.[1]);
    if (roots && roots !== stages.at(-1)?.roots) stages.push({ depth, roots });
  }
  if (stages.length < 2) throw new Error(`${name} does not grow with the depth`);
  const deepest = stages.at(-1);
  await s.hash(`${hash}&orbitDepth=${deepest.depth}`);
  await s.settle(600);
  // Switching the growth on starts it.
  await s.hash(`${hash}&orbitDepth=${deepest.depth}&grow=true`);
  const each = Math.round(seconds * s.fps);
  // Time in levels. It starts slowly, for the simple roots to be seen alone, and gathers pace.
  for (let f = 0, t = 0; t < stages.length + REACH; f++) {
    const { depth } = stages[Math.min(stages.length - 1, Math.floor(t))];
    await s.caption(
      depth
        ? `${name} · orbits of the roots within reflection depth ${depth}`
        : `${name} · ${ORBITS}`,
    );
    const pace = (0.3 + 0.7 * ease(Math.min(1, f / 75))) / each;
    await s.frame(1, LEVEL_MS * pace);
    t += pace;
  }
  await s.caption(
    `${name} · orbits of the roots within reflection depth ${deepest.depth} · ${deepest.roots} roots`,
  );
  await s.frame(1, LEVEL_MS);
  await s.frame(75);
}

/** g^{+n} as the app writes it. */
function extended(family, rank, n) {
  return `${family}${sub(rank)}${sup(`+${n}`)}`;
}

/** One root diagram after another, each held for `frames`. */
async function gallery(s, pictures, what, frames) {
  for (const [hash, name] of pictures) {
    await s.hash(hash);
    await s.settle(600);
    // A little smaller than the app's fit, clear of the caption.
    await s.wheel(60);
    // Away from the roots, so that none is ringed as hovered.
    await s.page.mouse.move(3, 3);
    await s.caption(`${name} · ${what}`);
    await s.frame(frames);
  }
}

const [out, ...names] = process.argv.slice(2);
if (!out) throw new Error('usage: clips.mjs <out> [name...]');
for (const name of names.length ? names : Object.keys(CLIPS)) {
  const clip = CLIPS[name];
  if (!clip) throw new Error(`no clip ${name}: ${Object.keys(CLIPS).join(', ')}`);
  // ENCODE=1 encodes the frames of an earlier run again.
  if (!process.env.ENCODE) await record({ name, out, hash: clip.hash, scene: clip.scene });
  const { hash: _hash, scene: _scene, ...encoding } = clip;
  encode({ name, out, ...encoding });
}
