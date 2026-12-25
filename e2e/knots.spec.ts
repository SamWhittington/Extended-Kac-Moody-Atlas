/** The view 'Coxeter knots', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  canvas,
  changed,
  frames,
  moves,
  none,
  picture,
  restsAs,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const planes = (page: Page) => page.getByRole('group', { name: 'Planes' }).getByRole('button');

/** Stop everything that moves by itself. */
async function still(page: Page) {
  await toggle(page, 'Run').click();
  await toggle(page, 'Turn the 3-sphere').click();
  return atRest(page);
}

/** The middle of the picture, clear of the panel. */
async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const inset = box.width > 1000 ? 314 : 0;
  return { x: box.x + (box.width - inset) / 2, y: box.y + box.height / 2 };
}

/** Move the pointer outwards from the middle until it meets a bead. */
async function findBead(page: Page) {
  const { x, y } = await middle(page);
  for (let r = 20; r < 260; r += 12)
    for (let a = 0; a < 6.2; a += 0.6) {
      await page.mouse.move(x + r * Math.cos(a), y + r * Math.sin(a));
      await frames(page);
      if (await tooltip(page).count()) return;
    }
  throw new Error('no bead was met');
}

test('says what every kind of algebra shows', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['E8', '1/30 and 11/30 of a turn', '240 roots on 4 (1, 11) torus knots', 'linked 11 times'],
    ['E8', 'Every bead is 2 roots, one 1.6180 = (1 + √5)/2 times as long'],
    ['A1', 'reverses the only axis'],
    ['G2', '12 roots on 2 (1, 5) torus knots', 'The two linked 5 times'],
    ['D4', '24 roots on 3 (1, 3) torus knots and 1 circle'],
    ['E8+0', '238 roots up to δ on 4 (3, 5) torus knots and 2 circles', 'A true knot, 10₁₂₄'],
    ['A1+0', 'gather where it ends, at δ and at −δ'],
    ['G2+0', 'moves the roots along δ', 'circles of roots that keep their level'],
    ['A1+1', 'stretches a direction by λ = 2.618034', '6 strands'],
    ['E8+1', 'by 62.8° and stretches a direction by λ = 1.176281', '20 strands'],
  ]) {
    await page.goto(`/#${name}/knots`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('two exponents choose the knot', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A4/knots');
  await expect(status(page)).toContainText('20 roots on 4 (1, 2) torus knots');
  await expect(planes(page)).toHaveText(['1', '2', '3', '4']);
  await expect(page.locator('main button[aria-pressed=true]', { hasText: /^[1-4]$/ })).toHaveText([
    '1',
    '2',
  ]);
  const first = await still(page);
  await planes(page).nth(2).click();
  await expect(page).toHaveURL(/pair=103/);
  await expect(status(page)).toContainText('(1, 3) torus knots');
  await planes(page).nth(1).click();
  await expect(page).toHaveURL(/pair=203/);
  await expect(status(page)).toContainText('A true knot, the trefoil');
  await changed(page, first);
  // Another algebra has other planes: it opens on its own.
  await page.getByRole('button', { name: 'E₈ Gosset' }).click();
  await expect(page).toHaveURL(/#E8\/knots$/);
  await expect(status(page)).toContainText('(1, 11) torus knots');
  // An extended one: two planes in place of a plane and the stretch.
  await page.goto('/#E8+1/knots');
  await expect(planes(page)).toHaveCount(9);
  await page.goto('/#E8+1/knots?pair=102');
  await expect(status(page)).toContainText('which never close');
  none(errors);
});

test('turn the ball and the 3-sphere, zoom, and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#D4/knots');
  await still(page);
  const { x, y } = await middle(page);
  // The 3-sphere had turned a little by itself.
  const reset = async () => {
    await page.mouse.dblclick(x, y);
    await page.mouse.move(x, 20);
  };
  await reset();
  const home = await atRest(page);
  const drag = async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 40, { steps: 5 });
    await page.mouse.up();
  };
  await drag();
  await changed(page, home);
  const turned = await atRest(page);
  await page.keyboard.down('Shift');
  await drag();
  await page.keyboard.up('Shift');
  await page.mouse.move(x, 20);
  await changed(page, turned);
  const flowed = await atRest(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -400);
  await page.mouse.move(x, 20);
  await changed(page, flowed);
  await atRest(page);
  await reset();
  await restsAs(page, home);
  none(errors);
});

test('the look, and what moves by itself', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#F4/knots');
  const home = await still(page);
  await toggle(page, 'Tori').click();
  await expect(page).toHaveURL(/glass=false/);
  await changed(page, home);
  const bare = await atRest(page);
  await page.getByRole('button', { name: 'Weyl orbit' }).click();
  await expect(page).toHaveURL(/colour=length/);
  await expect(status(page)).toContainText('W·{α₁, α₂}');
  await page.getByRole('button', { name: 'Strand' }).click();
  await expect(page).toHaveURL(/colour=orbit/);
  await changed(page, bare);
  const strands = await atRest(page);
  await page.getByRole('slider', { name: 'Speed' }).fill('200');
  await expect(page).toHaveURL(/speed=200/);
  await toggle(page, 'Run').click();
  await moves(page, strands);
  await toggle(page, 'Run').click();
  const stopped = await atRest(page);
  await toggle(page, 'Turn the 3-sphere').click();
  await moves(page, stopped);
  // Where the Weyl group has one orbit there is nothing to tell apart.
  await page.goto('/#E8/knots?colour=length');
  await expect(page.getByRole('button', { name: 'Weyl orbit' })).toBeDisabled();
  none(errors);
});

test('a bead names its roots', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2/knots');
  await still(page);
  await findBead(page);
  // One of the six roots, as w^k of the root its orbit starts with.
  await expect(tooltip(page).locator('b')).toHaveText(/^−?(α₁|α₂|α₁ \+ α₂|α₁ − α₂)$/);
  await expect(tooltip(page).locator('span')).toHaveText(/w|starts/);
  await page.mouse.move(5, 5);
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
  await page.goto('/#G2+1/knots');
  await expect(status(page)).toContainText('λ = 1.722084');
  await expect(canvas(page)).toHaveAttribute('data-still', '', { timeout: 60_000 });
  const before = await picture(page);
  await page.getByRole('button', { name: 'Coxeter knots' }).last().click();
  await expect(toggle(page, 'Turn the 3-sphere')).toBeVisible();
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  await changed(page, before);
  none(errors);
  await context.close();
});
