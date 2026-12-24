/** The Quantum billiard view, driven as a user would, against the known energies of its waves. */
import { expect, test, type Page } from '@playwright/test';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

const status = (page: Page) => page.locator('main [class*=status]');
const canvas = (page: Page) => page.locator('main canvas');
const slider = (page: Page, name: string) => page.getByRole('slider', { name, exact: true });
const button = (page: Page, name: string) =>
  page.locator('main [data-open]').getByRole('button', { name, exact: true });
const LOAD = { timeout: 20_000 };

/** The part of the picture clear of the panel and the status line. */
async function picture(page: Page): Promise<Buffer> {
  const box = (await canvas(page).boundingBox())!;
  return page.screenshot({
    clip: { x: box.x, y: box.y, width: box.width - 330, height: box.height - 90 },
  });
}

/**
 * The picture once two shots agree: at rest. They are far enough apart for the sharp frame that
 * follows a movement to have taken the place of the last one of it.
 */
async function settled(page: Page): Promise<Buffer> {
  let shot = await picture(page);
  const same = async () => {
    await page.waitForTimeout(500);
    return shot.equals((shot = await picture(page)));
  };
  await expect.poll(same, LOAD).toBe(true);
  return shot;
}

/** Bytes are compared to a boolean: a failing toEqual on images would print megabytes. */
const differs = async (page: Page, before: Buffer) => !(await settled(page)).equals(before);

test('AE3: the standing waves are the odd Maass cusp forms', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/quantum?level=1');
  await expect(status(page)).toContainText('R = 9.5337 · an odd Maass cusp form', LOAD);
  await expect(status(page)).toContainText('Hyperbolic triangle (2, 3, ∞)');
  const first = await settled(page);
  for (const [level, R] of [
    ['2', '12.1730'],
    ['3', '14.3585'],
    ['5', '16.6443'],
  ]) {
    await slider(page, 'Energy level').fill(level);
    await expect(status(page)).toContainText(`Level ${level}: `);
    await expect(status(page)).toContainText(`R = ${R}`);
    await expect(page).toHaveURL(new RegExp(`quantum\\?level=${level}$`));
  }
  expect(await differs(page, first)).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('two waves beat, and a packet starts where the picture is tapped', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/quantum?level=1');
  await expect(status(page)).toContainText('Level 1', LOAD);
  await button(page, 'Two waves').click();
  await slider(page, 'Second level').fill('2');
  await expect(status(page)).toContainText('Levels 1 and 2: frequencies 9.5337 and 12.1730');
  await expect(page).toHaveURL(/mode=mix/);
  const moving = await picture(page);
  await expect.poll(async () => (await picture(page)).equals(moving), LOAD).toBe(false);
  // Paused, the picture stands still.
  await page.getByText('Play', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Play' })).not.toBeChecked();
  const paused = await settled(page);
  await slider(page, 'Speed').fill('30');
  expect(await differs(page, paused)).toBe(false);

  await button(page, 'Packet').click();
  await expect(status(page)).toContainText('A packet of 64 standing waves');
  const start = await settled(page);
  await slider(page, 'Direction').fill('200');
  const turned = await settled(page);
  expect(turned.equals(start)).toBe(false);
  await slider(page, 'Fineness').fill('20');
  await expect(page).toHaveURL(/angle=200&pace=20/);
  const coarse = await settled(page);
  expect(coarse.equals(turned)).toBe(false);
  const box = (await canvas(page).boundingBox())!;
  const at = { x: box.x + box.width * 0.4, y: box.y + box.height * 0.6 };
  await page.mouse.click(at.x, at.y);
  const dropped = await settled(page);
  expect(dropped.equals(coarse)).toBe(false);
  // A double-click takes the view and the packet back.
  await page.mouse.dblclick(at.x, at.y);
  await expect.poll(async () => (await picture(page)).equals(coarse), LOAD).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('colour, walls and the list of triangles', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/quantum?level=6');
  await expect(status(page)).toContainText('R = 18.1809', LOAD);
  const sign = await settled(page);
  await button(page, 'Density').click();
  const density = await settled(page);
  expect(density.equals(sign)).toBe(false);
  await page.getByText('Walls', { exact: true }).click();
  await expect(page.getByRole('checkbox', { name: 'Walls' })).toBeChecked();
  expect(await differs(page, density)).toBe(true);
  await expect(page).toHaveURL(/level=6&look=density&walls=true/);
  // A table of infinite area, closed at its waists.
  await page
    .getByRole('option', { name: /infinite area/ })
    .first()
    .click();
  await expect(status(page)).toContainText('closed by a wall at the waist of each funnel', LOAD);
  // Dragging moves the picture; a double-click resets it.
  const before = await settled(page);
  const box = (await canvas(page).boundingBox())!;
  const at = { x: box.x + box.width * 0.4, y: box.y + box.height * 0.5 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 90, at.y + 60, { steps: 5 });
  await page.mouse.up();
  expect(await differs(page, before)).toBe(true);
  await page.mouse.dblclick(at.x, at.y);
  await expect.poll(async () => (await picture(page)).equals(before), LOAD).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('finite and affine algebras: spherical and Euclidean tables', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  // Six mirrors of A3: the lowest anti-invariant harmonic has degree 6.
  await page.goto('/#A3/quantum?level=1');
  await expect(status(page)).toContainText('E = l(l + 1), l = 6', LOAD);
  await expect(status(page)).toContainText('Spherical triangle (2, 3, 3)');
  // Nine of B3, and the next has degree 13.
  await page.goto('/#B3/quantum?level=2');
  await expect(status(page)).toContainText('l = 13', LOAD);
  // The equilateral triangle: m² + mn + n² = 3, then 7 twice.
  await page.goto('/#A2+0/quantum?level=3');
  await expect(status(page)).toContainText('E = 7/3 E₁', LOAD);
  await expect(status(page)).toContainText('Euclidean triangle (3, 3, 3)');
  await page.goto('/#E8/quantum');
  await expect(status(page)).toContainText('Level 30', LOAD);
  // Two simple roots make no triangle.
  await page.goto('/#A2/quantum');
  await expect(page.getByText(/no triangle to serve as a table/)).toBeVisible(LOAD);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('explains itself, and works on a phone', async ({ browser }) => {
  test.slow();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const errors = watchErrors(page);
  await page.goto('/#G2+1/quantum');
  await expect(status(page)).toContainText('Hyperbolic triangle (2, 6, 6)', LOAD);
  await page.getByRole('button', { name: 'Quantum billiard' }).last().click();
  await expect(page.getByText('The billiard as a wave.')).toBeVisible();
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main summary, main input')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  await expect(page.getByRole('img', { name: /standing wave/ })).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
  await page.close();
});
