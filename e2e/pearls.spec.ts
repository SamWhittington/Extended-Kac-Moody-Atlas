/** The view 'Pearls', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, moves, none, picture, restsAs, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const groups = (page: Page) =>
  page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');

async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}

/** Open the view and hold the ball still, turned as it is at first. */
async function open(page: Page, hash: string): Promise<Buffer> {
  await page.goto(`/#${hash}`);
  await toggle(page, 'Rotate').click();
  await atRest(page);
  const { x, y } = await middle(page);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  return atRest(page);
}

test('every kind of algebra has its pearls, with the numbers known for them', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    [
      'G2+1',
      'W[3, 3, 6]: one kind of pearl, tiled by Ĝ₂',
      'volume 0.042289',
      '85.33% of space, the most',
    ],
    ['C2+1', 'W[3, 4, 4]: one kind of pearl, tiled by Ĉ₂', 'volume 0.076330', '81.88% of space'],
    ['A1+1', 'W(2, 3, ∞): one kind of pearl', '95.49% of the plane of their circle, the most'],
    ['A1+2', 'W[3, 3, ∞]', 'infinite volume'],
    ['E8+10', 'one kind of pearl, tiled by Â₂', 'volume 0.084578'],
    [
      'G2+0',
      'W(2, 3, 6) fixes one point at infinity, that of its null root',
      'The null root is 3α₁ + 2α₂ + α₀',
    ],
    ['A1+0', 'W[∞] fixes one point at infinity, that of its null root', 'The null root is α₁ + α₀'],
    ['E8+0', 'W(3, 3, 3) fixes one point at infinity'],
  ]) {
    await page.goto(`/#${name}/pearls`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  await page.goto('/#E8/pearls');
  await expect(page.getByText('A finite algebra has no null roots')).toBeVisible();
  await expect(canvas(page)).toBeHidden();
  none(errors);
});

test('the groups of the list, and the cusps they are seen from', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+1/pearls');
  await toggle(page, 'Rotate').click();
  await expect(page.getByRole('group', { name: 'Seen from' })).toHaveCount(0);
  await groups(page).nth(1).click();
  await expect(page).toHaveURL(/group=1/);
  await expect(status(page)).toContainText('W[4, 4, 4]: 2 kinds of pearl');
  const first = await atRest(page);
  const from = page.getByRole('group', { name: 'Seen from' }).getByRole('button');
  await expect(from).toHaveText(['Ĉ₂', 'Ĉ₂′']);
  await from.nth(1).click();
  await expect(page).toHaveURL(/cusp=1/);
  await changed(page, first);
  await from.first().click();
  await restsAs(page, first);
  await page.getByRole('button', { name: 'Cusp', exact: true }).click();
  await expect(page).toHaveURL(/colour=kind/);
  await changed(page, first);
  await expect(page.locator('main [class*=legend]')).toContainText('Ĉ₂′');
  // Every control says what it does on hover.
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  none(errors);
});

test('size, cut, inlay and breath', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'G2+1/pearls');
  await slider(page, 'Size').fill('50');
  await expect(page).toHaveURL(/size=50/);
  // A quarter of the volume at half the size.
  await expect(status(page)).toContainText('The pearls fill 21.33% of space');
  await changed(page, first);
  await slider(page, 'Size').fill('140');
  await expect(status(page)).toContainText('The pearls overlap');
  await slider(page, 'Size').fill('100');
  await restsAs(page, first);
  await slider(page, 'Cut open').fill('0');
  await expect(page).toHaveURL(/cut=0/);
  await changed(page, first);
  await slider(page, 'Cut open').fill('60');
  await restsAs(page, first);
  await toggle(page, 'Inlay').click();
  await expect(page).toHaveURL(/engraved=false/);
  await changed(page, first);
  await toggle(page, 'Inlay').click();
  await restsAs(page, first);
  await toggle(page, 'Breathe').click();
  await expect(page).toHaveURL(/size=\d+/);
  await moves(page, first);
  await slider(page, 'Size').fill('100');
  await expect(toggle(page, 'Breathe').locator('input')).not.toBeChecked();
  await restsAs(page, first);
  none(errors);
});

test('turn, zoom, name a pearl, bring it to the front and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const home = await open(page, 'G2+1/pearls');
  const { x, y } = await middle(page);
  // The great pearl at the back, seen through the cut.
  await page.mouse.move(x + 60, y - 10);
  await expect(tooltip(page)).toContainText('3α₁ + 2α₂ + α₀');
  await expect(tooltip(page)).toContainText('the null root of a vertex of the chamber');
  await page.mouse.click(x + 60, y - 10);
  await page.mouse.move(2, 2);
  await changed(page, home);
  const front = await atRest(page);
  expect(front.equals(home)).toBe(false);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 30, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(2, 2);
  await changed(page, front);
  const turned = await atRest(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -500);
  await changed(page, turned);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  none(errors);
});

test('the pearl of δ, cut open', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'G2+0/pearls');
  await expect(page.getByRole('group', { name: 'Colour' })).toHaveCount(0);
  const { x, y } = await middle(page);
  await page.mouse.move(x - 60, y + 60);
  await expect(tooltip(page)).toContainText(
    'the null root, which every reflection of the group fixes',
  );
  await page.mouse.move(2, 2);
  await slider(page, 'Cut open').fill('0');
  await changed(page, first);
  await slider(page, 'Cut open').fill('60');
  await restsAs(page, first);
  // Three groups of three roots.
  await expect(groups(page)).toHaveCount(3);
  await groups(page).nth(2).click();
  await expect(status(page)).toContainText('W(3, 3, 3)');
  none(errors);
});

test('a string of pearls has no corner to cut', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'A1+1/pearls');
  await expect(slider(page, 'Size')).toBeVisible();
  await expect(slider(page, 'Cut open')).toHaveCount(0);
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
  await page.goto('/#A1+2/pearls');
  await expect(status(page)).toContainText('W[3, 3, ∞]');
  // Nothing moves by itself.
  await atRest(page);
  const before = await picture(page);
  await page.getByRole('button', { name: 'Pearls' }).last().click();
  await expect(slider(page, 'Size')).toBeVisible();
  await changed(page, before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  none(errors);
  await context.close();
});
