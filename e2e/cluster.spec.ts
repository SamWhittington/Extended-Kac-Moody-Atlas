/** The cluster fans: clusters counted, mutations followed, and every control. */
import { expect, test, type Page } from '@playwright/test';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

// Software GL on a busy machine can take seconds to draw the first picture.
const LOAD = { timeout: 15_000 };

const canvas = (page: Page) => page.locator('main canvas');
const shot = (page: Page) => canvas(page).screenshot();
const card = (page: Page) => page.getByRole('figure', { name: 'The seed picked out' });
const mutate = (page: Page, k: number) => page.getByRole('button', { name: `mutate at ${k}` });
/** The three cluster variables of the seed picked out. */
const variables = (page: Page) => card(page).locator('dd').allInnerTexts();

async function centre(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}
/** Under software GL a frame may take a second on a busy machine, and several must agree. */
const SETTLE = { timeout: 40_000 };

/** A picture that no longer changes. */
async function settled(page: Page) {
  let before = await shot(page);
  await expect
    .poll(async () => {
      await page.waitForTimeout(500);
      return before.equals((before = await shot(page)));
    }, SETTLE)
    .toBe(true);
  return before;
}

test('finite types close up, whichever way the arrows point', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, text] of [
    ['A3', 'finite type: 14 clusters of 9 variables'],
    ['B3', 'finite type: 20 clusters of 12 variables'],
    ['C3', 'finite type: 20 clusters of 12 variables'],
    ['E8', 'finite type: 14 clusters of 9 variables'],
  ]) {
    await page.goto(`/#${name}/cluster`);
    await expect(page.getByText(text)).toBeVisible(LOAD);
    const arrows = page.getByRole('group', { name: 'Arrows' }).getByRole('button');
    await expect(arrows).toHaveCount(2);
    await arrows.first().click();
    await expect(page).toHaveURL(/orientation=\d/);
    await expect(page.getByText(text)).toBeVisible();
  }
  // A finite Weyl group has no Tits cone but the whole space.
  await expect(page.getByRole('checkbox', { name: 'Tits cone' })).toBeDisabled();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('mutating: there and back, and once round the pentagon', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A3/cluster');
  await expect(card(page).getByText('The first seed')).toBeVisible(LOAD);
  expect(await variables(page)).toEqual(['x₁', 'x₂', 'x₃']);
  await mutate(page, 1).click();
  await expect(card(page).getByText('1 mutation away')).toBeVisible();
  // The first exchange has the simple root as denominator.
  expect(await variables(page)).toEqual(['x[α₁]', 'x₂', 'x₃']);
  await expect(page).toHaveURL(/seed=\d+/);
  await mutate(page, 1).click();
  await expect(card(page).getByText('The first seed')).toBeVisible();
  await expect(page).toHaveURL(/#A3\/cluster$/);

  // Nodes joined by a single arrow: five exchanges at the two in turn come back to the cluster,
  // by the pentagon of A2, whose variables are named by the positive roots of A2.
  const seen = new Set<string>();
  for (let k = 0; k < 5; k++) {
    // The node to exchange is the one that was not exchanged last, which the third never is.
    const third = (await variables(page)).indexOf('x₃');
    const last = k === 0 ? -1 : Number(await page.evaluate(() => sessionStorage.getItem('last')));
    const next = [0, 1, 2].find((i) => i !== third && i !== last)!;
    const before = await variables(page);
    await mutate(page, next + 1).click();
    await expect.poll(() => variables(page)).not.toEqual(before);
    const after = await variables(page);
    const fresh = after.find((x) => !before.includes(x))!;
    seen.add(fresh);
    await page.evaluate((i) => sessionStorage.setItem('last', String(i)), after.indexOf(fresh));
  }
  await expect(card(page).getByText('The first seed')).toBeVisible();
  expect([...seen].sort()).toEqual(['x[α₁ + α₂]', 'x[α₁]', 'x[α₂]', 'x₁', 'x₂'].sort());
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('AE3: picking and naming triangles, turning, zooming and coming back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/cluster');
  await expect(
    page.getByText('indefinite type: the 12,000 largest of infinitely many clusters'),
  ).toBeVisible(LOAD);
  await expect(page.getByText('Coxeter element c = s₁s₀s₋₁')).toBeVisible();
  const { x, y } = await centre(page);
  await page.mouse.move(5, 5);
  const home = await settled(page);

  await page.mouse.move(x + 230, y);
  const tip = page.locator('[class*=tooltip]');
  await expect(tip).toContainText(/\d+ mutations? from the first/);
  const steps = /(\d+) mutation/.exec(await tip.innerText())![1];
  const names = (await tip.locator('b').allInnerTexts()).sort();
  await page.mouse.click(x + 230, y);
  await expect(card(page).getByText(new RegExp(`^${steps} mutations? away`))).toBeVisible();
  expect((await variables(page)).sort()).toEqual(names);

  // Drag, zoom and turn, then a double click brings back the first picture and the first seed.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y + 60, { steps: 6 });
  await page.waitForTimeout(150);
  await page.mouse.up();
  await page.mouse.wheel(0, -500);
  await page.mouse.move(5, 5);
  expect((await settled(page)).equals(home)).toBe(false);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(5, 5);
  await expect(card(page).getByText('The first seed')).toBeVisible();
  await expect.poll(async () => (await shot(page)).equals(home), LOAD).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('every control, and the three kinds of slice', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2+0/cluster');
  await expect(
    page.getByText('affine type: the 12,000 largest of infinitely many clusters'),
  ).toBeVisible(LOAD);
  // A triangle of arrows may be turned one by one, but not into a cycle.
  const arrows = page.getByRole('group', { name: 'Arrows' }).getByRole('button');
  await expect(arrows).toHaveCount(3);
  await expect(arrows.nth(1)).toBeDisabled();
  await arrows.nth(0).click();
  await expect(arrows.nth(1)).toBeEnabled();

  const inside = await settled(page);
  await page.getByText('Tits cone', { exact: true }).click();
  await expect(page).toHaveURL(/tits=true/);
  await expect.poll(async () => (await shot(page)).equals(inside), LOAD).toBe(false);

  await page.getByRole('slider', { name: 'Mutations' }).fill('3');
  await expect(page).toHaveURL(/steps=3/);
  await page.getByRole('slider', { name: 'Mutations' }).fill('40');
  await expect(page).not.toHaveURL(/steps=/);

  await page.getByRole('button', { name: 'Outside' }).click();
  await expect(page).toHaveURL(/from=outside/);
  await page.getByRole('checkbox', { name: 'Rotate' }).uncheck({ force: true });
  await settled(page);
  await page.getByText('Grow', { exact: true }).click();
  await expect(page).toHaveURL(/grow=true/);
  await page.getByRole('button', { name: 'Inside' }).click();
  await expect(page).not.toHaveURL(/from=/);

  // Another slice starts again from its own first cluster; so does another algebra.
  await page.goto('/#G2+1/cluster?seed=7');
  await expect(card(page).getByText(/\d+ mutations? away/)).toBeVisible(LOAD);
  await page.getByRole('option').nth(3).click();
  await expect(card(page).getByText('The first seed')).toBeVisible(LOAD);
  await page.goto('/#G2+1/cluster?seed=7');
  await page.locator('aside').getByRole('button', { name: 'F', exact: true }).click();
  await expect(page).toHaveURL(/#F4\+1\/cluster$/);
  await expect(card(page).getByText('The first seed')).toBeVisible(LOAD);

  await page.goto('/#A2/cluster');
  await expect(page.getByText(/span fewer than three dimensions/)).toBeVisible(LOAD);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});
