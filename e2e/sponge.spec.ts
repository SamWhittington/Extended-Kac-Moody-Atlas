/** The view 'Character sponges', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, moves, none, picture, restsAs, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const choice = (page: Page, group: string, name: string | RegExp) =>
  page.getByRole('group', { name: group }).getByRole('button', { name, exact: true });
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

/** The middle of the ball, clear of the panel. */
async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}

/** Open the view, hold the sponge still, and go back to where it was before it began to drift. */
async function open(page: Page, hash: string): Promise<Buffer> {
  await page.goto(`/#${hash}`);
  await toggle(page, 'Drift').click();
  await atRest(page);
  const { x, y } = await middle(page);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  return atRest(page);
}

test('every kind of algebra has a sponge, with the numbers known for it', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    [
      'E8',
      'χ of the adjoint 248 of E₈ on the torus of A₃',
      '248 = 15 + 10·6 + 16·4 + 16·4 + 45·1 under A₃',
      'from −8 to 248',
      'a wall of genus 6',
    ],
    ['A3', 'from −1 to 15', 'a wall of genus 4'],
    ['G2', 'χ of the sum of 14 of G₂ and 3 of A₁'],
    ['A1', 'χ of the sum of 3, one for each of three A₁', 'a wall of genus 3'],
    ['E8+0', 'Θ of Q(E₈) at τ = 0.50i'],
    ['F4+0', 'Θ of the lattice M of the translations in the Weyl group of F₄⁽¹⁾'],
    ['A1+1', 'Θ of Q(A₁) with two A₁ added'],
    ['E8+3', 'Θ of Q(E₈) ⊕ A₂ at τ = 0.50i, on the torus of A₂+A₁'],
    ['D4(3)+1', 'Θ of Q(G₂)'],
  ]) {
    await page.goto(`/#${name}/sponge`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('the choices of representation, torus and colour', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'E8/sponge');
  await expect(page.getByText('Least value −8')).toBeVisible();
  await choice(page, 'Representation', '3,875').click();
  await expect(page).toHaveURL(/module=1/);
  await expect(status(page)).toContainText('χ of 3,875 of E₈');
  await expect(page.getByText('Least value −8')).toHaveCount(0);
  await changed(page, first);
  await choice(page, 'Representation', '248').click();
  await restsAs(page, first);
  await choice(page, 'Torus', 'A₂A₁').click();
  await expect(page).toHaveURL(/group=1/);
  await expect(status(page)).toContainText('on the torus of A₂A₁');
  await expect(status(page)).toContainText('248 = (8,1)');
  await changed(page, first);
  await choice(page, 'Torus', 'A₃').click();
  await restsAs(page, first);
  await choice(page, 'Colour walls by', 'χ of 3,875').click();
  await expect(page).toHaveURL(/colour=second/);
  await changed(page, first);
  await choice(page, 'Colour walls by', 'Depth').click();
  await restsAs(page, first);
  await toggle(page, 'Rings').click();
  await expect(page).toHaveURL(/rings=false/);
  await changed(page, first);
  // Another algebra begins with its own adjoint representation and first torus.
  await page.goto('/#E8/sponge?module=2&group=1');
  await expect(status(page)).toContainText('χ of 27,000 of E₈ on the torus of A₂A₁');
  await page
    .getByRole('group', { name: 'Type' })
    .getByRole('button', { name: 'F', exact: true })
    .click();
  await expect(status(page)).toContainText('χ of the adjoint 52 of F₄ on the torus of B₃');
  await expect(page).toHaveURL(/#F4\/sponge$/);
  none(errors);
});

test('the level, the scale and the height of τ', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const first = await open(page, 'A3/sponge?module=2');
  // The representation 6 is 2(cos x + cos y + cos z): its walls pinch at ±2.
  await expect(page.getByText('Schwarz’s surface P')).toBeVisible();
  await slider(page, 'Solid').fill('50');
  await expect(page).toHaveURL(/fill=50/);
  await expect(status(page)).toContainText('χ ≥ 0 on 50% of the torus · from −6 to 6');
  await expect(status(page)).toContainText('a wall of genus 3 between two mazes');
  await changed(page, first);
  await slider(page, 'Solid').fill('12');
  await expect(status(page)).toContainText('one separate ball');
  await slider(page, 'Solid').fill('92');
  await expect(status(page)).toContainText('one closed hollow');
  const before = await atRest(page);
  await slider(page, 'Scale').fill('200');
  await expect(page).toHaveURL(/scale=200/);
  await changed(page, before);
  // The page stays, and with it the drift that is off.
  await page.goto('/#E8+0/sponge');
  await expect(status(page)).toContainText('at τ = 0.50i');
  const theta = await atRest(page);
  await slider(page, 'Height').fill('100');
  await expect(page).toHaveURL(/height=100/);
  // E₄(i).
  await expect(status(page)).toContainText('at τ = 1.00i');
  await expect(status(page)).toContainText('to 1.46');
  await changed(page, theta);
  none(errors);
});

test('turn, move, zoom, read a value and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const home = await open(page, 'E8/sponge');
  const { x, y } = await middle(page);
  await page.mouse.move(x, y);
  await expect(page.locator('main [class*=tooltip]')).toContainText('χ = ');
  await expect(page.locator('main [class*=tooltip]')).toContainText('α₁, α₃, α₄ turn by');
  await page.mouse.down();
  await expect(page.locator('main [class*=tooltip]')).toHaveCount(0);
  await page.mouse.move(x + 90, y + 40, { steps: 5 });
  await page.mouse.up();
  await changed(page, home);
  const turned = await atRest(page);
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(x + 30, y - 40, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await changed(page, turned);
  const moved = await atRest(page);
  await page.mouse.wheel(0, -300);
  await changed(page, moved);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  none(errors);
});

test('the flood and the drift move by themselves', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const still = await open(page, 'A3/sponge');
  await toggle(page, 'Flood').click();
  await expect(page).toHaveURL(/fill=\d+/);
  await moves(page, still);
  await toggle(page, 'Flood').click();
  const level = await slider(page, 'Solid').inputValue();
  await atRest(page);
  await expect(slider(page, 'Solid')).toHaveValue(level);
  // The slider takes over from the flood.
  await toggle(page, 'Flood').click();
  await slider(page, 'Solid').fill('58');
  await expect(toggle(page, 'Flood').locator('input')).not.toBeChecked();
  await restsAs(page, still);
  await toggle(page, 'Drift').click();
  await moves(page, still);
  // Every control says what it does on hover.
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  none(errors);
});

test('with reduced motion nothing moves by itself', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#A2/sponge');
  await atRest(page);
  await toggle(page, 'Flood').click();
  await atRest(page);
  await expect(slider(page, 'Solid')).toHaveValue('58');
  none(errors);
  await context.close();
});

test('on a phone', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#B3/sponge');
  await expect(status(page)).toContainText('χ of the adjoint 21 of B₃');
  const before = await picture(page);
  await page.getByRole('button', { name: 'Character sponges' }).last().click();
  await expect(slider(page, 'Solid')).toBeVisible();
  await moves(page, before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  none(errors);
  await context.close();
});
