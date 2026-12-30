/** The view 'Knotted cosmologies', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, moves, none, picture, restsAs, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const eras = (page: Page) => page.getByRole('group', { name: 'Eras' }).locator('output');
const chips = (page: Page) =>
  page.getByRole('group', { name: 'Shortest trajectories' }).getByRole('button');
/** The ball in the triangle, by its place. */
const ball = (page: Page) => page.locator('main figure circle[transform]');

async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}

/** Open the view with nothing moving by itself: a knot is there at once, the bead at its start. */
async function open(page: Page, hash: string): Promise<Buffer> {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/#${hash}`);
  return atRest(page);
}

test('every kind of algebra has its triangle, and says whose it is', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const [name, text] of [
    ['A1+1', 'The whole billiard of A₁⁺¹, the triangle (2, 3, ∞) of PGL₂(ℤ)'],
    ['A2(2)+1', 'The whole billiard of A₂⁽²⁾⁺¹'],
    ['E8+1', 'The slice (2, 3, ∞) of E₈⁺¹, whose whole billiard has 9 dimensions'],
    ['G2+10', 'The slice (2, 3, ∞) of G₂⁺¹⁰, whose whole billiard has 12 dimensions'],
    ['D4(3)+2', 'The slice (2, 3, ∞) of D₄⁽³⁾⁺²'],
    ['C3+0', 'C₃⁽¹⁾ is affine, its billiard flat and without eras: this is a slice of C₃⁺¹'],
    ['F4', 'F₄ is finite and has no such billiard: this is a slice of its over-extension F₄⁺¹'],
    [
      'A1',
      'A₁ is finite and has no such billiard: this is the whole one of its over-extension A₁⁺¹',
    ],
  ]) {
    await page.goto(`/#${name}/cosmologies?eras=12`);
    await expect(status(page), name).toContainText(text);
    await expect(status(page), name).toContainText('Linking number with the trefoil 1 − 2 = −1');
    await expect(canvas(page)).toBeVisible();
    await expect(ball(page)).toBeVisible();
  }
  none(errors);
});

test('step the eras, add one and take it away: the knot follows, and the URL', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'A1+1/cosmologies?eras=1&others=0');
  await expect(status(page)).toContainText(
    'period 2 log((1 + √5)/2) = 0.9624, from the golden mean',
  );
  await expect(status(page)).toContainText('A glide');
  await button(page, 'Lengthen era 1').click();
  await expect(status(page)).toContainText('period 2 log(1 + √2) = 1.7627, from the silver mean');
  await expect(page).toHaveURL(/eras=2/);
  await changed(page, first);
  await button(page, 'Add an era').click();
  await expect(eras(page)).toHaveText(['2', '1']);
  await expect(status(page)).toContainText(
    'Eras 2, 1, … · trace 4 · period 2 log(2 + √3) = 2.6339',
  );
  await expect(status(page)).toContainText('2 − 1 = 1');
  await expect(status(page)).toContainText('The curve itself is not knotted');
  // At 1 an era can only go, but not the last.
  await button(page, 'Remove era 2').click();
  await button(page, 'Shorten era 1').click();
  await expect(eras(page)).toHaveText(['1']);
  await expect(button(page, 'Remove era 1')).toBeDisabled();
  // 1, 1 is the same trajectory.
  await button(page, 'Add an era').click();
  await expect(status(page)).toContainText('Eras 1, … · trace 1');
  await page.mouse.move(2, 2);
  await restsAs(page, first);
  await page.goto('/#A1+1/cosmologies?eras=2111&others=0');
  await expect(status(page)).toContainText('The curve itself is a trefoil');
  await page.reload();
  await expect(eras(page)).toHaveText(['2', '1', '1', '1']);
  // Eight eras of nine epochs are the most.
  await page.goto('/#A1+1/cosmologies?eras=99999998&others=0');
  await expect(eras(page)).toHaveCount(8);
  await expect(button(page, 'Add an era')).toHaveCount(0);
  await expect(button(page, 'Lengthen era 1')).toBeDisabled();
  await expect(status(page)).toContainText('9 − 9 + 9 − 9 + 9 − 9 + 9 − 8 = 1');
  none(errors);
});

test('the list of the shortest, and how many are drawn', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'E8+1/cosmologies?eras=4&others=0');
  await expect(chips(page).first()).toHaveText('1');
  await expect(chips(page).nth(3)).toHaveText('1 2');
  await expect(chips(page).nth(4)).toHaveAttribute('aria-pressed', 'true');
  await chips(page).nth(3).click();
  await expect(page).toHaveURL(/eras=12/);
  await expect(chips(page).nth(3)).toHaveAttribute('aria-pressed', 'true');
  await expect(status(page)).toContainText('Eras 1, 2, …');
  await chips(page).nth(4).click();
  await restsAs(page, first);
  await slider(page, 'Others').fill('6');
  await expect(page).toHaveURL(/others=6/);
  await changed(page, first);
  await slider(page, 'Others').fill('0');
  await restsAs(page, first);
  none(errors);
});

test('the bead ties a knot and runs, and the ball in the triangle with it', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  // Fast, for a slow machine draws few frames, and time does not run on without them.
  await page.goto('/#A1+1/cosmologies?eras=31&others=0&speed=400');
  await expect(toggle(page, 'Run').locator('input')).toBeChecked();
  // The era that the bead is in is marked, one after the other.
  await expect(page.locator('main [data-current=true] output')).toHaveText('1');
  await expect(page.locator('main [data-current=true] output')).toHaveText('3');
  await toggle(page, 'Run').click();
  await atRest(page);
  const { x, y } = await middle(page);
  await page.mouse.dblclick(x, y - 330);
  await page.mouse.move(2, 2);
  const first = await atRest(page);
  const start = (await ball(page).getAttribute('transform'))!;
  // Another knot is tied, and the last one leaves nothing behind.
  await chips(page).first().click();
  await changed(page, first);
  await page.goto('/#A1+1/cosmologies?eras=31&others=0');
  await page.mouse.move(2, 2);
  await restsAs(page, first);
  await expect(ball(page)).toHaveAttribute('transform', start);
  // Threads appear one after another, and go.
  await slider(page, 'Others').fill('3');
  await changed(page, first);
  await slider(page, 'Others').fill('0');
  await restsAs(page, first);
  await slider(page, 'Speed').fill('200');
  await expect(page).toHaveURL(/speed=200/);
  await toggle(page, 'Run').click();
  await moves(page, first);
  await expect(ball(page)).not.toHaveAttribute('transform', start);
  await toggle(page, 'Run').click();
  await atRest(page);
  const there = (await ball(page).getAttribute('transform'))!;
  await page.waitForTimeout(300);
  await expect(ball(page)).toHaveAttribute('transform', there);
  none(errors);
});

test('turn, zoom, name a knot, tie it with a click and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const home = await open(page, 'G2+1/cosmologies?eras=4&others=1');
  await page.mouse.move(500, 520);
  await expect(tooltip(page)).toContainText('Eras 4, …');
  // The thread of the golden trajectory.
  await page.mouse.move(700, 640);
  await expect(tooltip(page)).toContainText('Eras 1, …');
  await expect(tooltip(page)).toContainText('period 0.9624 · not linked with the trefoil');
  await page.mouse.move(2, 2);
  await expect(tooltip(page)).toHaveCount(0);
  await restsAs(page, home);
  const { x, y } = await middle(page);
  const drag = async () => {
    await page.mouse.move(x, y - 200);
    await page.mouse.down();
    await page.mouse.move(x + 90, y - 150, { steps: 4 });
    await page.mouse.up();
    await page.mouse.move(2, 2);
  };
  await drag();
  await changed(page, home);
  const turned = await atRest(page);
  await page.keyboard.down('Shift');
  await drag();
  await page.keyboard.up('Shift');
  await changed(page, turned);
  const flowed = await atRest(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -500);
  await changed(page, flowed);
  await page.mouse.dblclick(x, y - 330);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  // A double-click on a thread takes back what its first click did.
  await page.mouse.dblclick(700, 640);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  await expect(page).toHaveURL(/eras=4&/);
  await page.mouse.click(700, 640);
  await expect(page).toHaveURL(/eras=1&/);
  await expect(status(page)).toContainText('Eras 1, …');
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
  await page.goto('/#A1+1/cosmologies');
  await expect(status(page)).toContainText('The whole billiard of A₁⁺¹');
  // Nothing moves by itself, and a knot is there at once.
  const before = await atRest(page);
  const card = (await page.locator('main figure').boundingBox())!;
  expect(card.x).toBeGreaterThanOrEqual(0);
  expect(card.y + card.height).toBeLessThan(400);
  await button(page, 'Knotted cosmologies').last().click();
  await expect(toggle(page, 'Run').locator('input')).not.toBeChecked();
  await button(page, 'Lengthen era 2').click();
  await expect(page).toHaveURL(/eras=3212/);
  await button(page, 'Knotted cosmologies').last().click();
  await changed(page, before);
  // The bead runs when it is asked to.
  const still = await picture(page);
  await button(page, 'Knotted cosmologies').last().click();
  await toggle(page, 'Run').click();
  await button(page, 'Knotted cosmologies').last().click();
  await moves(page, still);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  none(errors);
  await context.close();
});
