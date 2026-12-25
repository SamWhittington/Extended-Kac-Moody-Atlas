/** The view 'Gold and enamel', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { ENAMELS } from '../src/render/enamel/palette';
import {
  atRest,
  canvas,
  changed,
  clear,
  frames,
  moves,
  none,
  PATIENT,
  restsAs,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const button = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('button', { name, exact: true });

/** Moves the pointer off the ball, so that no tooltip is in the picture. */
const aside = (page: Page) => page.mouse.move(360, 70);

/** The view with the ball standing still, turned back to where it was at first. */
async function open(page: Page, hash: string) {
  await page.goto(`/#${hash}`);
  await expect(toggle(page, 'Rotate')).toBeVisible();
  await toggle(page, 'Rotate').click();
  await atRest(page);
  const box = (await canvas(page).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width * 0.35, box.y + box.height / 2);
  await aside(page);
  return atRest(page);
}

test('says what the limit set of every kind of algebra is', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['E8', 'W(2, 3, 3): 24 panels, and no limit points'],
    ['B3', 'W(2, 3, 4): 48 panels'],
    ['A1', 'One reflection: 2 panels'],
    ['G2', 'Two mirrors: 12 panels'],
    ['A1+0', 'Two parallel mirrors: a single limit point'],
    ['G2+0', 'W(2, 3, 6): a single limit point'],
    ['A1+1', 'W(2, 3, ∞): the limit set is a circle'],
    ['A2(2)+1', 'W(2, 3, ∞): the limit set is a circle'],
    // The Apollonian gasket.
    ['E8+1', 'gold is what discs tiled by W(2, 3, ∞) leave over', 'Hausdorff dimension 1.3057'],
    ['E8+1', '3 groups of finite volume are left out: their limit set is the whole sphere'],
  ]) {
    await page.goto(`/#${name}/enamel`);
    for (const text of texts) await expect(status(page), name).toContainText(text, PATIENT);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('names under the pointer the panel whose colour is seen there', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const shot = await open(page, 'E8/enamel?engraved=false');
  const clip = await clear(page);
  const centre = { x: clip.width / 2 + 8, y: (clip.height + 90) / 2 };
  const points = Array.from({ length: 40 }, (_, k) => {
    const [r, angle] = [42 * Math.sqrt(k + 1), k * 2.39996];
    return {
      x: Math.round(centre.x + r * Math.cos(angle)),
      y: Math.round(centre.y + r * Math.sin(angle)),
    };
  });
  const shown = await page.evaluate(
    async ({ png, at }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [image.width, image.height];
      const g = c.getContext('2d')!;
      g.drawImage(image, 0, 0);
      return at.map(({ x, y }) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]);
    },
    { png: shot.toString('base64'), at: points },
  );
  let right = 0;
  let seen = 0;
  const lengths = new Set<number>();
  for (const [k, p] of points.entries()) {
    const rgb = shown[k];
    if (Math.max(...rgb) < 45) continue; // deep shade beside a wire
    await page.mouse.move(clip.x + p.x, clip.y + p.y);
    await frames(page); // or the panel named may still be the one before
    await expect(tooltip(page)).toBeVisible();
    const n = Number(/(\d+) reflections? from/.exec(await tooltip(page).innerText())![1]);
    // The enamel is lit with neutral light: of the colours, its own is the nearest in hue.
    const hue = ENAMELS.royal.map((hex) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return rgb.reduce((s, x, i) => s + x * c[i], 0) / (Math.hypot(...rgb) * Math.hypot(...c));
    });
    seen++;
    if (hue.indexOf(Math.max(...hue)) === n) {
      right++;
      lengths.add(n);
    }
  }
  expect(seen).toBeGreaterThan(24);
  expect(right / seen).toBeGreaterThan(0.75);
  expect(lengths.size).toBeGreaterThan(3);
  await expect(tooltip(page)).toContainText(/w = \S+/);
  none(errors);
});

test('mirrors, group, enamels and engraving change the picture and the address', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  let before = await open(page, 'E8+1/enamel');
  const step = async (act: () => Promise<unknown>, url: RegExp) => {
    await act();
    await expect(page).toHaveURL(url);
    await aside(page);
    await changed(page, before);
    before = await atRest(page);
  };
  await step(() => button(page, 'Enamels', 'Dusk').click(), /palette=dusk/);
  await step(() => button(page, 'Enamels', 'Garden').click(), /palette=garden/);
  await step(() => toggle(page, 'Engraving').click(), /engraved=false/);
  const items = page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');
  await step(() => items.nth(3).click(), /group=3/);
  await step(() => button(page, 'Mirrors', 'Three').click(), /mirrors=three/);
  await expect(page).not.toHaveURL(/group=/);
  await expect(status(page)).toContainText('the limit set is a circle');
  await expect(status(page)).not.toContainText('left out');
  await page.reload();
  await expect(status(page)).toContainText('the limit set is a circle');
  await expect(button(page, 'Enamels', 'Garden')).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(page, 'Engraving').locator('input')).not.toBeChecked();
  none(errors);
});

test('turns, zooms without end and comes back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const home = await open(page, 'E8+1/enamel');
  const box = (await canvas(page).boundingBox())!;
  const [x, y] = [box.x + box.width * 0.35, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 40, { steps: 5 });
  await page.mouse.up();
  await aside(page);
  await changed(page, home);
  let last = await atRest(page);
  await toggle(page, 'Dive into the gold').click();
  await aside(page);
  await moves(page, last);
  await expect(status(page)).toContainText(
    'Each step of w magnifies 2.890 times and turns by 128.2°',
  );
  await page.waitForTimeout(1500);
  await toggle(page, 'Dive into the gold').click();
  last = await atRest(page);
  await page.mouse.move(x + 40, y - 30);
  for (let k = 0; k < 12; k++) await page.mouse.wheel(0, -400);
  await aside(page);
  await changed(page, last);
  await atRest(page);
  await page.mouse.dblclick(x, y);
  await aside(page);
  await restsAs(page, home);
  none(errors);
});

test('rotates by itself, and dives only where there is something to dive into', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2/enamel');
  await expect(status(page)).toContainText('6 panels');
  await aside(page);
  const now = await page.screenshot({ clip: await clear(page) });
  await moves(page, now);
  await expect(toggle(page, 'Dive into the gold').locator('input')).toBeDisabled();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await page.goto('/#A1+1/enamel');
  await expect(toggle(page, 'Dive into the gold').locator('input')).toBeEnabled();
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  none(errors);
});

test('stands still for those who ask for less motion', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#G2+0/enamel');
  await expect(status(page)).toContainText('a single limit point');
  await atRest(page);
  none(errors);
  await context.close();
});

test('on a phone the jewel fits the screen and turns under a finger', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#E8+1/enamel');
  await expect(status(page)).toContainText('gold is what discs');
  await expect(canvas(page)).toHaveAttribute('data-still', '', PATIENT);
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  const shot = () => page.screenshot({ clip: { x: 0, y: 250, width: 390, height: 350 } });
  const before = await shot();
  await page.mouse.move(195, 420);
  await page.mouse.down();
  await page.mouse.move(260, 440, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  none(errors);
  await context.close();
});
