/**
 * Draws the stills of the guide: of each live picture of its pages, and of each picture on its first
 * page, into src/guide/posters/.
 *
 *     npm run posters                    those that are missing
 *     npm run posters -- all             every one
 *     npm run posters -- E8-roots …      those named
 *
 * It needs a development server (npm run dev) at BASE, and cwebp.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://localhost:5173/';
const PAGES = 'src/guide/pages';
const OUT = 'src/guide/posters';
const SIZE = ['960', '600'];
/** Narrow enough that a view leaves no room for its panel. */
const FRAME = { width: 640, height: 400 };
const AT_ONCE = 4;

/** The picture alone, over the whole window. What stands over it keeps its place, for the layout. */
const BARE = `
  aside, header { display: none !important }
  [class*=stage] > :not([class*=host], [class*=charts]) { visibility: hidden !important }
  [class*=app] { display: block !important }
  [class*=stage] { position: fixed !important; inset: 0 }
  [class*=charts] { grid-template-rows: 2fr 1fr !important; padding: 12px !important }`;

/** The drawing of a figure, whole and as large as the window allows. */
const ALONE = `position: fixed; inset: 0; z-index: 99; width: 100%; max-width: none; height: 100%;
  padding: 12px; background: #07090d; object-fit: contain; align-content: center`;

/** Closer by so much of the wheel, and turned by a drag. */
const seen = (wheel, dx, dy) => async (page) => {
  const [x, y] = [FRAME.width / 2, FRAME.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -wheel);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  // Held still for a moment, so that nothing spins on.
  await page.waitForTimeout(250);
  await page.mouse.up();
  await page.mouse.move(2, 2);
};

/** What to do with a picture before it is taken; the others only have to come to rest. */
const SCENES = {
  // From the three nodes that it begins with to E₈: four more, and then one below the third.
  DiagramBuilder: async (page) => {
    const GRID = 44;
    const sheet = page.locator('[data-widget=DiagramBuilder] svg').first();
    for (const [x, y] of ['6 2', '7 2', '8 2', '9 2', '9 2', '5 2', '5 3', '5 3'].map((p) =>
      p.split(' ').map((n) => GRID * n),
    )) {
      const at = await sheet.evaluate(
        (svg, p) => new DOMPoint(...p).matrixTransform(svg.getScreenCTM()).toJSON(),
        [x, y],
      );
      await page.mouse.click(at.x, at.y);
    }
  },
  'roots?layout=coxeter3d': seen(400, 0, 70),
  'roots?layout=affine3d': seen(500, 0, 24),
  lightcone: seen(160, 0, 16),
  cosmologies: seen(150, 0, 0),
  enamel: seen(120, -150, 60),
  // The surface as it begins, before it opens out to infinity.
  monodromy: (page) => page.evaluate(() => (location.hash += '?play=false')),
  // Drops have to spread, and those of different colours to meet.
  toda: async (page) => {
    for (const [x, y] of [
      [200, 130],
      [430, 260],
      [330, 90],
    ]) {
      await page.mouse.click(x, y);
      await page.waitForTimeout(1300);
    }
    await page.waitForTimeout(1500);
  },
};

const texts = Object.fromEntries(
  readdirSync(PAGES).map((f) => [f.slice(0, -3), readFileSync(join(PAGES, f), 'utf8')]),
);
const wanted = [
  ...Object.values(texts).flatMap((t) => [...t.matchAll(/^:::+live (#\S+)/gm)]),
  ...readFileSync('src/guide/lessons.ts', 'utf8').matchAll(/picture: '([^']+)'/g),
].map((m) => m[1]);

/** As in src/guide/blocks/posters.ts. */
const nameOf = (picture) => picture.replace(/\W+/g, '-').replace(/^-|-$/g, '');
const fileOf = (picture) => join(OUT, `${nameOf(picture)}.webp`);

const args = process.argv.slice(2);
if (args.includes('all'))
  for (const f of readdirSync(OUT))
    if (!wanted.some((p) => fileOf(p).endsWith(`/${f}`))) rmSync(join(OUT, f));
const queue = [...new Set(wanted)].filter((p) =>
  args.length ? args.includes('all') || args.includes(nameOf(p)) : !existsSync(fileOf(p)),
);

const browser = await chromium.launch({ args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
await Promise.all(Array.from({ length: AT_ONCE }, work));
await browser.close();

async function work() {
  for (let picture = queue.shift(); picture; picture = queue.shift()) {
    const context = await browser.newContext({ viewport: FRAME, deviceScaleFactor: 2 });
    const page = await context.newPage();
    // A change to a file would load the page anew under the picture.
    await page.routeWebSocket(/./, () => {});
    page.on('pageerror', (e) => console.error(`${picture}: ${e.message}`));
    const png = join(tmpdir(), `${nameOf(picture)}.png`);
    await (picture.startsWith('#') ? view : figure)(page, picture, png);
    execFileSync('cwebp', ['-quiet', '-q', '80', '-resize', ...SIZE, png, '-o', fileOf(picture)]);
    rmSync(png);
    await context.close();
    console.log(fileOf(picture));
  }
}

/** A view of the atlas, filling the frame. */
async function view(page, hash, path) {
  await page.addInitScript((css) => {
    addEventListener('DOMContentLoaded', () => {
      document.head.appendChild(document.createElement('style')).textContent = css;
    });
  }, BARE);
  await page.goto(BASE + hash);
  await page.waitForSelector('[class*=stage] :is(canvas, svg)');
  const idle = () => !document.querySelector('main [role=progressbar][aria-hidden=false]');
  await page.waitForTimeout(700);
  await page.waitForFunction(idle);
  await SCENES[/\/(.+)/.exec(hash)[1]]?.(page);
  // Pictures that gather samples say when they are done, and those that move never do.
  await page.waitForSelector('canvas[data-still]', { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(800);
  await page.screenshot({ path });
}

/** The drawing of a figure, on the page that holds it. */
async function figure(page, name, path) {
  const [lesson] = Object.entries(texts).find(([, t]) => t.includes(`:::widget ${name}\n`));
  await page.setViewportSize({ width: FRAME.width, height: 1000 });
  await page.goto(`${BASE}learn/#${lesson}`);
  await page.locator(`[data-widget=${name}]`).scrollIntoViewIfNeeded();
  const drawing = page.locator(`[data-widget=${name}] :is([class*=split], svg, canvas)`).first();
  await drawing.waitFor();
  await drawing.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await SCENES[name]?.(page);
  await page.setViewportSize(FRAME);
  await drawing.evaluate((el, css) => {
    el.style.cssText = css;
    document.activeElement.blur();
  }, ALONE);
  await page.waitForTimeout(600);
  await page.screenshot({ path });
}
