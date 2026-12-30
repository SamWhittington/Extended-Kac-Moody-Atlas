/** The view 'Lattice sky', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  canvas,
  changed,
  moves,
  none,
  PATIENT,
  picture,
  restsAs,
  tooltip,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const speed = (page: Page) => page.getByRole('slider', { name: 'Speed', exact: true });
const groups = (page: Page) =>
  page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');

/** The middle of the picture, where one looks ahead. */
async function ahead(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}

/** Open the view and hold the sky still, at rest at the start. */
async function open(page: Page, hash: string): Promise<Buffer> {
  await page.goto(`/#${hash}`);
  await toggle(page, 'Rotate').click();
  await atRest(page);
  return home(page);
}

async function home(page: Page): Promise<Buffer> {
  const { x, y } = await ahead(page);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await expect(status(page)).toContainText('Speed 0.000 c', PATIENT);
  return atRest(page);
}

test('every kind of algebra has its sky, and says what stands there', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [hash, ...texts] of [
    ['A2+1/sky', 'W{2, 2, 3, 3, 3, 3}: 399,774 of its null roots, all over the sky'],
    ['G2+1/sky?lines=true', 'W[3, 3, 6]', 'Lines join null roots with (δ, δ′) = −1'],
    ['D4(3)+1/sky?group=2', 'W[3, 6, 3]', 'all over the sky'],
    ['E8+10/sky?group=3', 'W[3, 3, ∞]', 'crowding to a fractal'],
    ['A1+2/sky', 'W[3, 3, ∞]', 'crowding to a fractal'],
    ['A1+1/sky', 'W(2, 3, ∞): 2,026 of its null roots, on one great circle'],
    ['A1+1/sky?group=5', 'W(2, ∞, ‖0.96)', 'near a Cantor set on a circle'],
    ['A2(2)+1/sky', 'on one great circle'],
    ['G2+0/sky', 'a single star', 'It is 3α₁ + 2α₂ + α₀'],
    ['A2(2)+0/sky', 'a single star', 'It is 2α₁ + α₀'],
  ]) {
    await page.goto(`/#${hash}`);
    for (const text of texts) await expect(status(page), hash).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  // One star has none to be joined to, and nowhere to fly for ever.
  for (const name of ['Constellations', 'Accelerate for ever'])
    await expect(toggle(page, name).locator('input')).toBeDisabled();
  await expect(groups(page)).toHaveCount(0);
  await page.goto('/#E8/sky');
  await expect(page.getByText('A finite algebra has no null roots')).toBeVisible();
  await expect(canvas(page)).toBeHidden();
  none(errors);
});

test('speed, constellations and groups are kept in the address', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2+1/sky');
  await expect(status(page)).toContainText('Speed 0.700 c against the start · rapidity 0.87');
  await toggle(page, 'Rotate').click();
  const first = await atRest(page);
  await speed(page).fill('30');
  await expect(page).toHaveURL(/speed=30/);
  await expect(status(page)).toContainText('Speed 0.300 c');
  await changed(page, first);
  await toggle(page, 'Constellations').click();
  await expect(page).toHaveURL(/lines=true/);
  await expect(status(page)).toContainText('the largest product of two different stars');
  await groups(page).nth(1).click();
  await expect(page).toHaveURL(/group=1/);
  await expect(status(page)).toContainText('(δ, δ′) = −2');
  await page.reload();
  await expect(status(page)).toContainText('(δ, δ′) = −2');
  await expect(status(page)).toContainText('Speed 0.300 c');
  await expect(toggle(page, 'Constellations').locator('input')).toBeChecked();
  none(errors);
});

test('look round, name a star, fly from it, and come to rest at the start', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const start = await open(page, 'A2+1/sky');
  const { x, y } = await ahead(page);
  // The brightest star, to the left and above.
  const box = (await canvas(page).boundingBox())!;
  const scale = Math.sqrt((box.width - 314) * box.height) / 1.52;
  const [left, up] = [x - 0.155 * scale, y - 0.082 * scale];
  await page.mouse.move(left, up);
  await expect.poll(() => tooltip(page)).toContain('α₁ + α₂ + α₀');
  expect(await tooltip(page)).toContain('as at the start');
  await page.mouse.wheel(0, -500);
  await expect.poll(() => tooltip(page), PATIENT).toContain('redshifted');
  await expect(status(page)).toContainText('Speed 0.635 c', PATIENT);
  await page.mouse.move(2, 2);
  expect(await tooltip(page)).toBe('');
  await changed(page, start);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 40, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(2, 2);
  await changed(page, start);
  await home(page);
  await restsAs(page, start);
  none(errors);
});

test('the flight along the axis goes on until one takes the helm', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const start = await open(page, 'A1+1/sky');
  await toggle(page, 'Accelerate for ever').click();
  await expect(status(page)).toContainText('With each step of w², a rapidity of 1.925');
  await moves(page, start);
  await expect(status(page)).not.toContainText('Speed 0.0', PATIENT);
  const { x, y } = await ahead(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 200);
  await expect(toggle(page, 'Accelerate for ever').locator('input')).not.toBeChecked();
  await atRest(page);
  await home(page);
  await restsAs(page, start);
  none(errors);
});

test('on a phone, with reduced motion', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#A1+2/sky');
  await expect(status(page)).toContainText('crowding to a fractal');
  // Nothing moves by itself.
  await atRest(page);
  const before = await picture(page);
  await page.getByRole('button', { name: 'Lattice sky' }).last().click();
  await expect(speed(page)).toBeVisible();
  await changed(page, before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  none(errors);
  await context.close();
});
