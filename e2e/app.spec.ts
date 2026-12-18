import { expect, test, type Page } from '@playwright/test';

/** Fail on any uncaught error or console error. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

const canvas = (page: Page) => page.locator('main canvas');

test('opens on the E8 root system', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.getByText('240 roots · 6,720 edges')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('E₈');
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('every view draws for finite, affine and extended algebras', async ({ page }) => {
  const errors = watchErrors(page);
  for (const name of ['B3', 'G2+0', 'E8+1', 'A1+2']) {
    for (const view of ['roots', 'disk', 'ball']) {
      await page.goto(`/#${name}/${view}`);
      // Finite and affine Weyl groups have no hyperbolic 3-space: the ball explains why instead.
      if (view === 'ball' && !name.includes('+'))
        await expect(page.getByText(/acts on a sphere/)).toBeVisible();
      else if (view === 'ball' && name.endsWith('+0'))
        await expect(page.getByText(/Euclidean space/)).toBeVisible();
      else await expect(canvas(page)).toBeVisible();
      await page.waitForTimeout(300);
    }
  }
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the disk follows the pointer and double-click resets it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/disk');
  await expect(page.getByText('acting on the hyperbolic plane')).toBeVisible();
  const box = (await canvas(page).boundingBox())!;
  const centre = { x: box.x + box.width * 0.35, y: box.y + box.height / 2 };
  // Byte comparisons with a boolean result: a failing toEqual on images would diff megabytes.
  const shot = () => canvas(page).screenshot();
  let before = await shot();
  await expect.poll(async () => before.equals((before = await shot()))).toBe(true); // settled
  await page.mouse.move(centre.x, centre.y);
  await page.mouse.down();
  await page.mouse.move(centre.x + 120, centre.y + 40, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  await page.mouse.dblclick(centre.x, centre.y);
  await expect.poll(async () => (await shot()).equals(before), { timeout: 10_000 }).toBe(true);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('view options live in the URL', async ({ page }) => {
  await page.goto('/#G2+1/disk?mode=tiling');
  await expect(page.getByRole('button', { name: 'Tiling' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: 'Mirrors' }).click();
  await expect(page).toHaveURL(/#G2\+1\/disk$/);
  await page.goto('/#X9+9/nowhere?layout=nonsense');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('E₈');
});

test('hovering a root names it', async ({ page }) => {
  await page.goto('/#A2/roots');
  await expect(page.getByText('6 roots')).toBeVisible();
  const box = (await canvas(page).boundingBox())!;
  // Search the picture for a root.
  for (let x = box.x + 40; x < box.x + box.width - 340; x += 12) {
    for (let y = box.y + 40; y < box.y + box.height - 40; y += 12) {
      await page.mouse.move(x, y);
      if (await page.getByText('depth 0').isVisible()) {
        await expect(page.locator('main').getByText(/^−?α[₁₂]$/)).toBeVisible();
        return;
      }
    }
  }
  throw new Error('no root found under the pointer');
});

test('rapid switching between algebras and views never breaks', async ({ page }) => {
  // Dozens of full renders; under software GL on a busy CPU these take most of a minute.
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8+1/roots');
  const sidebar = page.locator('aside');
  for (let k = 0; k < 3; k++) {
    for (const family of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
      await sidebar.getByRole('button', { name: family, exact: true }).click();
      const tabs = page.getByRole('navigation', { name: 'Views' });
      await tabs
        .getByRole('button', { name: ['Root system', 'Poincaré disk', 'Poincaré ball'][k] })
        .click();
    }
  }
  await sidebar.getByRole('button', { name: 'Extended' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('G₂⁺¹');
  await expect(page.getByText(/mirrors/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the disk can show every mirror of the Weyl group through its plane', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#G2+1/disk');
  await page.getByText(/^Every mirror of W/).click();
  await expect(page.getByText(/\+ \d+ further mirrors of W\(G₂⁺¹\) within depth 12/)).toBeVisible();
  await page.goto('/#G2+0/disk');
  await expect(page.getByRole('checkbox', { name: /^Every mirror of W/ })).toBeDisabled();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the root graph of Fig. 2a names the Weyl word of a root on hover', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/disk?mode=graph&depth=22');
  await expect(page.getByText('1,894 roots within distance 22 of α₁')).toBeVisible();
  const box = (await canvas(page).boundingBox())!;
  let text = '';
  for (let x = box.x + 200; x < box.x + 420 && !text; x += 4) {
    for (let y = box.y + 300; y < box.y + 480 && !text; y += 4) {
      await page.mouse.move(x, y);
      const tip = page.locator('[class*=tooltip]');
      if ((await tip.count()) && (await tip.innerText()).includes('w = '))
        text = await tip.innerText();
    }
  }
  // The displayed root must be w⁻¹α₁ for the displayed word (A1+1: α1, α0, α-1).
  const [root, line] = text.split('\n');
  const word = /w = ([^(]+)\(/.exec(line)![1].trim().split(' ');
  const index: Record<string, number> = { '₁': 0, '₀': 1, '₋₁': 2 };
  const cartan = [
    [2, -2, 0],
    [-2, 2, -1],
    [0, -1, 2],
  ];
  let beta = [1, 0, 0];
  for (const s of [...word].reverse().map((t) => index[t.slice(1)])) {
    const c = cartan[s].reduce((sum, a, j) => sum + a * beta[j], 0);
    beta = beta.map((x, j) => (j === s ? x - c : x));
  }
  const shown = [0, 0, 0];
  for (const [, k, l] of root.matchAll(/(\d*)α([₀₁₋]+)/g)) shown[index[l]] = Number(k || 1);
  expect(shown).toEqual(beta);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the planar reflection graph of Fig. 2b has the orbits of the paper', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#C3+1/roots?layout=force2d&depth=12&signed=false&edges=reflections');
  await expect(page.getByText('320 roots · 536 edges')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole('checkbox', { name: 'Fill cells' })).toBeChecked();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});
