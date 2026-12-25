/** The view 'Soap films', driven as a user would. */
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
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string | RegExp) => page.locator('main label', { hasText: name });
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const walls = (page: Page) => page.getByRole('group', { name: 'Wall' }).getByRole('button');

/** The middle of the picture, clear of the panel. */
async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const inset = box.width > 1000 ? 314 : 0;
  return { x: box.x + (box.width - inset) / 2, y: box.y + box.height / 2 };
}

/** Stop what moves by itself, if it does, and go back to the first view. */
async function still(page: Page) {
  // From one address to the next on the same page the view keeps its switches.
  for (const name of ['Swirl', /Drift|Turn the 3-sphere/])
    if (await toggle(page, name).locator('input').isChecked()) await toggle(page, name).click();
  return reset(page);
}

async function reset(page: Page) {
  const { x, y } = await middle(page);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(x, 20);
  return atRest(page);
}

test('draws and describes every kind of algebra', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['E8', '192 chambers', '{4, 3, 3}, the tesseract: 7 bubbles', '24 films, 32 edges, 16 corners'],
    ['E8', 'Three films at every edge, four edges at every corner: Plateau’s laws'],
    ['A1', 'The standard single bubble: 1 bubble and the space outside', '1 film'],
    ['A2', 'The standard double bubble', '3 films, 1 edge'],
    ['B2', '3 bubbles and the space outside', 'Four films at every edge'],
    ['A3', 'The standard triple bubble', '6 films, 4 edges, 2 corners'],
    ['F4', '{3, 4, 3}, the 24-cell: 23 bubbles', '96 films, 96 edges, 24 corners'],
    ['A1+0', 'acting on Euclidean 3-space'],
    ['A2+0', 'Bubbles of 6 chambers', 'Plateau’s laws'],
    ['C3+0', '{4, 3, 4}, the cubic honeycomb: bubbles of 48 chambers', 'Four films'],
    ['A1+1', 'W(2, 3, ∞) acting on hyperbolic 3-space'],
    ['G2+1', '{6, 3, 3}, the hexagonal tiling honeycomb: bubbles without end'],
  ]) {
    await page.goto(`/#${name}/films`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
    // The renderer has taken the scene.
    await expect(page.getByText('could not be drawn')).toHaveCount(0);
  }
  none(errors);
});

test('a foam on one wall, or whole mirrors', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#F4/films');
  const foam = await still(page);
  await expect(walls(page)).toHaveText(['α₁', 'α₂', 'α₃', 'α₄']);
  await walls(page).nth(1).click();
  await expect(page).toHaveURL(/walls=2/);
  await expect(walls(page).nth(1)).toHaveAttribute('aria-pressed', 'true');
  await changed(page, foam);
  await page.getByRole('button', { name: 'Whole mirrors' }).click();
  await expect(page).toHaveURL(/walls=15/);
  await expect(status(page)).toContainText('24 mirrors in the whole group');
  await expect(status(page)).toContainText('18 where 4 meet, 32 where 3 meet, 72 where 2 meet');
  // Only the mirrors of the long roots.
  const mirrors = page.getByRole('group', { name: 'Mirrors' }).getByRole('button');
  await expect(mirrors).toHaveText(['all roots', 'α₁, α₂', 'α₃, α₄']);
  await mirrors.nth(1).click();
  await expect(page).toHaveURL(/walls=3/);
  // Back to the foam seen last.
  await page.getByRole('button', { name: 'Foam' }).click();
  await expect(page).toHaveURL(/walls=2/);
  // Another group of the list, and another algebra, open on their own foams.
  const items = page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');
  await items.nth(1).click();
  await expect(page).toHaveURL(/group=1$/);
  await expect(status(page)).toContainText('{4, 3, 3}, the tesseract');
  await page.getByRole('button', { name: 'E₈⁺¹ E₁₀' }).click();
  await expect(page).toHaveURL(/#E8\+1\/films$/);
  await expect(status(page)).toContainText('hyperbolic 3-space');
  none(errors);
});

test('turn it, move through the space, zoom, and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const name of ['A3', 'G2+1']) {
    await page.goto(`/#${name}/films`);
    const home = await still(page);
    const { x, y } = await middle(page);
    const drag = async () => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 90, y + 50, { steps: 4 });
      await page.mouse.up();
      await page.mouse.move(x, 20);
    };
    await drag();
    await changed(page, home);
    const turned = await atRest(page);
    await page.keyboard.down('Shift');
    await drag();
    await page.keyboard.up('Shift');
    await changed(page, turned);
    const moved = await atRest(page);
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, -400);
    await page.mouse.move(x, 20);
    await changed(page, moved);
    await atRest(page);
    await page.mouse.dblclick(x, y);
    await page.mouse.move(x, 20);
    await restsAs(page, home);
  }
  none(errors);
});

test('colours, thickness, reach, and what moves by itself', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+0/films');
  let last = await still(page);
  const differs = async () => {
    await changed(page, last);
    last = await atRest(page);
  };
  await page.getByRole('slider', { name: 'Thickness' }).fill('240');
  await expect(page).toHaveURL(/thickness=240/);
  await differs();
  await page.getByRole('slider', { name: 'Reach' }).fill('60');
  await expect(page).toHaveURL(/reach=60/);
  await differs();
  await page.getByRole('button', { name: 'Weyl orbit' }).click();
  await expect(page).toHaveURL(/colour=orbit/);
  await expect(status(page)).toContainText('W·{α₁');
  await differs();
  await toggle(page, 'Swirl').click();
  await moves(page, last);
  await toggle(page, 'Swirl').click();
  last = await atRest(page);
  await toggle(page, 'Drift').click();
  await moves(page, last);
  // The 3-sphere has an end: nothing is left out.
  await page.goto('/#D4/films');
  await expect(toggle(page, 'Turn the 3-sphere')).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Reach' })).toHaveCount(0);
  none(errors);
});

test('a film names the root of its mirror', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1/films');
  await still(page);
  const { x, y } = await middle(page);
  await page.mouse.move(x, y);
  await expect(tooltip(page).locator('b')).toHaveText('α₁', PATIENT);
  await page.goto('/#A2/films');
  await still(page);
  // The two bubbles are parted by the mirror of one root, and lie behind those of the others.
  const roots = new Set<string>();
  for (const dx of [-170, 170]) {
    await page.mouse.move(x + dx, y);
    await expect(tooltip(page).locator('b')).toHaveText(/^α₁$|^α₂$|^α₁ \+ α₂$/, PATIENT);
    await atRest(page);
    roots.add(await tooltip(page).locator('b').innerText());
  }
  expect(roots.size).toBe(2);
  await page.mouse.move(x, 20);
  await expect(tooltip(page)).toHaveCount(0);
  none(errors);
});

test('stands still for those who prefer it, and fits a phone', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#E8/films');
  await expect(status(page)).toContainText('the tesseract');
  await expect(canvas(page)).toHaveAttribute('data-still', '', PATIENT);
  const before = await picture(page);
  await page.getByRole('button', { name: 'Soap films' }).last().click();
  await expect(page.getByRole('button', { name: 'Whole mirrors' })).toBeVisible();
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  await changed(page, before);
  none(errors);
  await context.close();
});
