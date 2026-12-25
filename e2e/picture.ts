/** What the tests of the views share: errors on the page, tooltips, and pictures at rest. */
import { expect, type Page } from '@playwright/test';

/**
 * Software GL can take seconds over a frame, and a screenshot waits for the frames before it: on
 * a shared CI runner, with another test beside it, the better part of a minute.
 */
export const PATIENT = { timeout: process.env.CI ? 150_000 : 60_000 };

/** Every uncaught error and console error of the page from now on. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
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

/** The picture as it is at this moment, moving or not, as bytes; what fades in CSS has faded. */
export const picture = async (page: Page): Promise<Buffer> =>
  page.screenshot({ clip: await clear(page), animations: 'disabled' });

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

/** Wait until the picture has come to rest as `to`. */
export const restsAs = (page: Page, to: Buffer) =>
  expect.poll(async () => (await atRest(page)).equals(to), PATIENT).toBe(true);
