/** The Potential landscape view, driven as a user would, against known least values. */
import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  canvas,
  changed,
  clear,
  frames,
  moves,
  none,
  picture,
  restsAs,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });

/** A point of the picture, by its place in the part clear of the panel. */
async function at(page: Page, x: number, y: number): Promise<[number, number]> {
  const box = await clear(page);
  return [box.x + box.width * x, box.y + box.height * y];
}

async function drag(page: Page, by: [number, number]) {
  const [x, y] = await at(page, 0.5, 0.5);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + by[0], y + by[1], { steps: 4 });
  await page.mouse.up();
}

test('AE3: couplings raise and sink the ridges, and the link keeps them', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/landscape');
  await expect(status(page)).toContainText('over all real roots of A₁⁺¹, (y, y) = −1');
  await expect(status(page)).toContainText(
    'Least value 91.18, at z = 0.252 + 1.273i in the modular triangle',
  );
  const both = await atRest(page);
  // One orbit alone is the potential of (3, 3, ∞), the other that of the ideal triangle.
  await slider(page, 'Coupling 1').fill('0');
  await expect(status(page)).toContainText('Least value 34.87');
  await changed(page, both);
  await expect(page).toHaveURL(/landscape\?g1=0$/);
  await slider(page, 'Coupling 2').fill('0');
  await expect(status(page)).toContainText('V has no least value');
  await slider(page, 'Coupling 1').fill('100');
  await expect(status(page)).toContainText('Least value 14.0');
  await slider(page, 'Coupling 2').fill('100');
  await restsAs(page, both);
  await slider(page, 'Coupling 2').fill('250');
  await page.reload();
  await expect(slider(page, 'Coupling 2')).toHaveValue('250');
  await expect(slider(page, 'Coupling 1')).toHaveValue('100');
  await atRest(page);
  none(errors);
});

test('a ball rolls, waits, keeps its energy and goes with a double-click', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/landscape');
  await expect(status(page)).toContainText('Point at the ground to read V');
  const empty = await atRest(page);
  const [x, y] = await at(page, 0.42, 0.62);
  await page.mouse.move(x, y);
  await expect(status(page)).toContainText(/V = \d+(\.\d\d)? at the pointer/);
  await page.mouse.click(x, y);
  await expect(status(page)).toContainText('The ball: energy');
  const energy = async () => /energy ([\d.]+)/.exec(await status(page).innerText())![1];
  const before = await energy();
  await moves(page, await picture(page));
  await page.getByText('Play', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Play' })).not.toBeChecked();
  const paused = await atRest(page);
  await slider(page, 'Speed').fill('30');
  await restsAs(page, paused);
  expect(await energy()).toBe(before);
  await page.getByText('Play', { exact: true }).click();
  await moves(page, paused);
  await page.mouse.dblclick(x, y);
  await restsAs(page, empty);
  await expect(status(page)).not.toContainText('The ball');
  none(errors);
});

test('drag moves, shift-drag turns and tilts, the wheel zooms, a double-click resets', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/landscape');
  const home = await atRest(page);
  await drag(page, [90, 50]);
  await changed(page, home);
  await expect(page).toHaveURL(/landscape$/);
  const moved = await atRest(page);
  await page.keyboard.down('Shift');
  await drag(page, [60, 60]);
  await page.keyboard.up('Shift');
  await expect(page).toHaveURL(/landscape\?tilt=26$/);
  await expect(slider(page, 'Tilt')).toHaveValue('26');
  await changed(page, moved);
  const [x, y] = await at(page, 0.5, 0.5);
  await page.mouse.move(x, y);
  const tilted = await atRest(page);
  await page.mouse.wheel(0, -400);
  await changed(page, tilted);
  await page.mouse.dblclick(x, y);
  await expect(page).toHaveURL(/landscape$/);
  await page.mouse.move(0, 0);
  await restsAs(page, home);
  await slider(page, 'Tilt').fill('0');
  await expect(page).toHaveURL(/tilt=0$/);
  await changed(page, home);
  none(errors);
});

test('every kind of algebra: what the status says is true', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [url, ...lines] of [
    // Six positive roots of one length: the least value is 6².
    ['A3', 'over all real roots of A₃, (y, y) = 1', 'Least value 36.00'],
    ['E8', 'the slice (2, 3, 3), (y, y) = 1', 'Least value 36.00'],
    // 8π², with (δ, y) = 1.
    ['A2+0', 'over all real roots of A₂⁽¹⁾, (δ, y) = 1', 'Least value 78.96', '(α₀, y) = 0.333'],
    [
      'E8+1',
      'the slice (2, 3, ∞)',
      'Over all real roots of E₈⁺¹ the sum diverges',
      'Least value 91.18',
    ],
    ['G2+1', 'the slice (2, 6, 6)', 'Least value'],
    ['A2(2)+1', 'over all real roots of A₂⁽²⁾⁺¹', 'Least value 175.22'],
  ]) {
    await page.goto(`/#${url}/landscape`);
    for (const line of lines) await expect(status(page)).toContainText(line);
    await atRest(page);
    await expect(slider(page, 'Tilt')).toHaveCount(url === 'A3' || url === 'E8' ? 0 : 1);
  }
  await page
    .getByRole('option', { name: /infinite area/ })
    .first()
    .click();
  await expect(status(page)).toContainText('V has no least value');
  await atRest(page);
  // Two simple roots make no slice.
  await page.goto('/#A2/landscape');
  await expect(page.getByText(/there is no slice with three mirrors/)).toBeVisible();
  none(errors);
});

test('with reduced motion a ball waits until it is let go', async ({ browser }) => {
  test.slow();
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const errors = watchErrors(page);
  await page.goto('/#A3/landscape');
  const empty = await atRest(page);
  await page.mouse.click(...(await at(page, 0.4, 0.45)));
  await changed(page, empty);
  await expect(status(page)).toContainText('of which 0.00 kinetic');
  const waiting = await atRest(page);
  await frames(page);
  await restsAs(page, waiting);
  await page.getByText('Play', { exact: true }).click();
  await moves(page, waiting);
  none(errors);
  await page.close();
});

test('explains itself, and works on a phone', async ({ browser }) => {
  test.slow();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = watchErrors(page);
  await page.goto('/#A1+1/landscape');
  await expect(status(page)).toContainText('Least value 91.18');
  const box = (await canvas(page).boundingBox())!;
  await page.touchscreen.tap(box.x + box.width * 0.45, box.y + box.height * 0.55);
  await expect(status(page)).toContainText('The ball: energy');
  await page.getByRole('button', { name: 'Potential landscape' }).last().click();
  await expect(page.getByText('For AE₃ = A₁⁺¹ this is the potential')).toBeVisible();
  await expect(slider(page, 'Coupling 2')).toBeVisible();
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main summary, main input')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  none(errors);
  await page.close();
});
