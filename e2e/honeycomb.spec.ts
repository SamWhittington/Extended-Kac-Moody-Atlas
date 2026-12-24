/** The view 'Inside the honeycomb', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

const canvas = (page: Page) => page.locator('main canvas');
const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });

/** The picture; compared as bytes with a boolean result, since a diff would be megabytes. */
const picture = (page: Page) => canvas(page).screenshot();
async function settled(page: Page): Promise<Buffer> {
  let before = await picture(page);
  await expect
    .poll(async () => before.equals((before = await picture(page))), { timeout: 20_000 })
    .toBe(true);
  return before;
}
const changed = (page: Page, from: Buffer) =>
  expect.poll(async () => (await picture(page)).equals(from), { timeout: 20_000 }).toBe(false);

test('names the honeycomb of every kind of algebra', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['G2+1', '{6, 3, 3}, the hexagonal tiling honeycomb: 4 edges at each vertex', 'hyperbolic'],
    ['F4', '{3, 4, 3}, the 24-cell: 8 edges at each vertex · 24 vertices, 96 edges', '3-sphere'],
    ['C3+0', '{4, 3, 4}, the cubic honeycomb: 6 edges at each vertex', 'Euclidean'],
    ['E8', '8 edges at each vertex · 24 vertices, 96 edges', '3-sphere'],
    ['A1+2', '{∞, 3, 3}: 4 edges at each vertex', 'hyperbolic'],
  ]) {
    await page.goto(`/#${name}/honeycomb`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  for (const [name, reason] of [
    ['A2', /needs four roots/],
    ['A1+1', /rank 3/],
  ] as const) {
    await page.goto(`/#${name}/honeycomb`);
    await expect(page.getByText(reason)).toBeVisible();
  }
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('ringing the nodes of the diagram chooses the honeycomb', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#F4/honeycomb');
  const rings = page.getByRole('group', { name: 'Ringed nodes' }).getByRole('button');
  await expect(rings).toHaveCount(4);
  await expect(rings.first()).toHaveAttribute('aria-pressed', 'true');
  // A honeycomb needs a ringed node: the only one cannot be taken away.
  await expect(rings.first()).toBeDisabled();
  await rings.nth(3).click();
  await expect(page).toHaveURL(/ring=9/);
  await expect(status(page)).toContainText('t₀₃{3, 4, 3}');
  // The runcinated 24-cell.
  await expect(status(page)).toContainText('8 edges at each vertex · 144 vertices, 576 edges');
  await rings.first().click();
  await expect(status(page)).toContainText('{3, 4, 3}, the 24-cell');
  await rings.first().click();
  await rings.nth(3).click();
  await expect(page).toHaveURL(/#F4\/honeycomb$/);
  // Vertices at infinity.
  await page.goto('/#G2+1/honeycomb?ring=8');
  await expect(status(page)).toContainText(
    '{3, 3, 6}, the order-6 tetrahedral honeycomb: the vertices are at infinity',
  );
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('look, fly, roll and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/honeycomb');
  await toggle(page, 'Sway').click();
  const home = await settled(page);
  const box = (await canvas(page).boundingBox())!;
  const [x, y] = [box.x + box.width * 0.35, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 90, y + 30, { steps: 5 });
  await page.mouse.up();
  await changed(page, home);
  const looked = await settled(page);
  await page.mouse.wheel(0, -240);
  await changed(page, looked);
  const flown = await settled(page);
  for (const key of ['w', 'ArrowLeft', 'e']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(250);
    await page.keyboard.up(key);
  }
  await changed(page, flown);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 120, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await settled(page);
  await page.mouse.dblclick(x, y);
  await expect.poll(async () => (await picture(page)).equals(home), { timeout: 20_000 }).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the ride along the Coxeter axis, and the look of the beams', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/honeycomb');
  await toggle(page, 'Sway').click();
  const still = await settled(page);
  await toggle(page, 'Ride the Coxeter axis').click();
  await expect(page).toHaveURL(/ride=true/);
  await expect(status(page)).toContainText('moves along its axis by log λ = 0.5435');
  await changed(page, still);
  await toggle(page, 'Ride the Coxeter axis').click();
  await toggle(page, 'Axes').click();
  await expect(page).toHaveURL(/axes=false/);
  const plain = await settled(page);
  await page.getByRole('slider', { name: 'Beams' }).fill('180');
  await expect(page).toHaveURL(/beams=180/);
  await changed(page, plain);
  await page.getByRole('slider', { name: 'Speed' }).fill('250');
  await expect(page).toHaveURL(/speed=250/);
  // The Coxeter element of F4 turns the 3-sphere by 2π/12 and 2π·5/12; that of Ĉ3 is a screw.
  await page.goto('/#F4/honeycomb?ride=true');
  await expect(status(page)).toContainText('a great circle by 30.0°, turning 150.0° about it');
  await page.goto('/#C3+0/honeycomb?ride=true');
  await expect(status(page)).toContainText('by 0.577 edges, turning 120.0° about it');
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('every kind of group in the list can be entered', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+1/honeycomb');
  await expect(page.getByRole('group', { name: 'Ringed nodes' })).toBeVisible();
  // Every control says what it does on hover.
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  const items = page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');
  await expect(items.first()).toBeVisible();
  const kinds = await items.evaluateAll((els) =>
    els.map((el) => el.querySelector('[class*=meta]')!.textContent!),
  );
  for (const kind of new Set(kinds)) {
    const k = kinds.indexOf(kind);
    await items.nth(k).click();
    await expect(items.nth(k)).toHaveAttribute('aria-selected', 'true');
    await expect(status(page)).toContainText('acting on hyperbolic 3-space');
  }
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('on a phone one flies with buttons', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/honeycomb');
  await expect(canvas(page)).toBeVisible();
  const forward = page.getByRole('button', { name: 'Fly forward' });
  await expect(forward).toBeVisible();
  const before = await picture(page);
  const box = (await forward.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  await page.waitForTimeout(300);
  await page.mouse.up();
  await changed(page, before);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
  await context.close();
});
