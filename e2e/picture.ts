/** What the tests of the views share: errors on the page, tooltips, and pictures at rest. */
import { expect, type Page } from '@playwright/test';

/**
 * Software GL can take seconds over a frame, and a screenshot waits for the frames before it: on
 * a shared CI runner, with another test beside it, the better part of a minute.
 */
export const PATIENT = { timeout: process.env.CI ? 150_000 : 60_000 };

/** Every uncaught error, console error and drawing call that WebGL refuses, which is a warning, from now on. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text());
  });
  return errors;
}

export const none = (errors: string[]) =>
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);

export const canvas = (page: Page) => page.locator('main canvas');

/** The part of the picture clear of the panel and the status line. */
export async function clear(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x, y: box.y, width: box.width - 330, height: box.height - 90 };
}

/**
 * The picture as it is at this moment, moving or not, as bytes; what fades in CSS has faded. A card
 * laid over it is left out: its text is there to be read, and the rims of its shapes are not
 * always rounded alike. So is the shadow of the panel, which grows when its texts arrive, and the
 * gradients behind the picture, whose rounding depends on how the browser divides the page.
 */
export const picture = async (page: Page): Promise<Buffer> =>
  page.screenshot({
    clip: await clear(page),
    animations: 'disabled',
    style: `main figure { visibility: hidden } main [data-open] { box-shadow: none !important }
      main > [class*=stage] { background-image: none !important }`,
  });

/** Let the page draw twice, so that what has just happened to it shows. */
export const frames = (page: Page) =>
  page.evaluate(async () => {
    for (let k = 0; k < 2; k++) await new Promise(requestAnimationFrame);
  });

/** The text of the tooltip, read at once; empty where there is none. */
export const tooltip = (page: Page) =>
  page.evaluate(
    () => document.querySelector<HTMLElement>('main [class*=tooltip]')?.innerText ?? '',
  );

/** What the view says of its picture: its status line comes with the data. */
const stateOf = (page: Page) =>
  page.evaluate(() => {
    if (document.querySelector('main [role=progressbar][aria-hidden=false]')) return 'computing';
    if (!document.querySelector('main [class*=status]')) return 'without data';
    return document.querySelector('main canvas[data-still]') ? 'at rest' : 'moving';
  });

/**
 * The picture at rest: nothing is being computed, and the stage has marked its last frame. Bytes
 * are compared to a boolean, never with toEqual: a difference of images would print megabytes.
 */
export async function atRest(page: Page): Promise<Buffer> {
  await expect
    .poll(async () => {
      const state = await stateOf(page);
      if (state !== 'at rest') return state;
      // Data show in the text a moment before they are handed to the picture: look once more.
      await frames(page);
      return stateOf(page);
    }, PATIENT)
    .toBe('at rest');
  return picture(page);
}

/** Wait until the picture has come to rest as another than `from`. */
export const changed = (page: Page, from: Buffer) =>
  expect.poll(async () => (await atRest(page)).equals(from), PATIENT).toBe(false);

/** Wait until the picture, which need not come to rest, is no longer `from`. */
export const moves = (page: Page, from: Buffer) =>
  expect.poll(async () => (await picture(page)).equals(from), PATIENT).toBe(false);

/** Where two pictures differ, and by how much, in words: a failure on CI shows no images. */
async function difference(page: Page, a: Buffer, b: Buffer): Promise<string> {
  if (a.equals(b)) return 'none';
  return page.evaluate(
    async (pngs) => {
      const [p, q] = await Promise.all(
        pngs.map(async (png) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const c = document.createElement('canvas');
          [c.width, c.height] = [image.width, image.height];
          const g = c.getContext('2d')!;
          g.drawImage(image, 0, 0);
          return g.getImageData(0, 0, c.width, c.height);
        }),
      );
      if (p.width !== q.width || p.height !== q.height)
        return `${p.width} × ${p.height} against ${q.width} × ${q.height} pixels`;
      const pixels = new Set<number>();
      let most = 0;
      p.data.forEach((v, i) => {
        if (v === q.data[i]) return;
        pixels.add(i >> 2);
        most = Math.max(most, Math.abs(v - q.data[i]));
      });
      const range = (of: (k: number) => number) => {
        const [low, high] = [...pixels].reduce(
          ([l, h], k) => [Math.min(l, of(k)), Math.max(h, of(k))],
          [Infinity, -Infinity],
        );
        return `${low}–${high}`;
      };
      const x = range((k) => k % p.width);
      const y = range((k) => Math.floor(k / p.width));
      return `${pixels.size} pixels at x ${x}, y ${y}, by up to ${most} of 255`;
    },
    [a, b].map((png) => png.toString('base64')),
  );
}

/** Wait until the picture has come to rest as `to`. */
export const restsAs = (page: Page, to: Buffer) =>
  expect.poll(async () => difference(page, await atRest(page), to), PATIENT).toBe('none');
