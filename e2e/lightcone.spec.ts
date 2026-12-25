/** The light cone: its controls, what it states about the roots, and how it moves. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, restsAs, tooltip, watchErrors } from './picture';

const slider = (page: Page, name: string) => page.getByRole('slider', { name });
/** The centre of the free part of the picture. */
async function centre(page: Page) {
  // Before it is given its size a canvas is 300 pixels wide.
  await expect.poll(async () => (await canvas(page).boundingBox())!.width).toBeGreaterThan(300);
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}
/** Stop the slow rotation, so that the picture stands still unless something moves it. */
async function standStill(page: Page) {
  await page.getByRole('checkbox', { name: 'Rotate' }).uncheck({ force: true });
  return atRest(page);
}
async function drag(page: Page, dx: number, dy: number) {
  const { x, y } = await centre(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  // Held still before letting go: no inertia.
  await page.waitForTimeout(150);
  await page.mouse.up();
}

test('AE3: the kinds of roots, the height, and roots named on hover', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/lightcone');
  await expect(
    page.getByText('66 real, 42 null, 319 imaginary positive roots to height 26'),
  ).toBeVisible();
  await expect(page.getByText('5,593')).toBeVisible();

  // Three simple roots, α1 + α0 + α-1 … at the lowest height, and the slider in the URL.
  await slider(page, 'Height').fill('5');
  await expect(page.getByText(/positive roots to height 5$/)).toBeVisible();
  await expect(page).toHaveURL(/#A1\+1\/lightcone\?height=5$/);
  await slider(page, 'Height').fill('26');
  await expect(page).toHaveURL(/#A1\+1\/lightcone$/);

  await standStill(page);
  const { x, y } = await centre(page);
  const seen = new Set<string>();
  for (let dy = -230; dy <= 200 && seen.size < 3; dy += 14)
    for (let dx = -200; dx <= 200 && seen.size < 3; dx += 16) {
      await page.mouse.move(x + dx, y + dy);
      const [root, facts] = (await tooltip(page)).split('\n');
      if (!facts) continue;
      const [, kind, norm, mult] =
        /^(real|null|imaginary) · \(β, β\) = (\S+) · height \d+ · multiplicity (\S+)$/.exec(facts)!;
      if (seen.has(kind)) continue;
      seen.add(kind);
      // The norm of the root named, from the Gram matrix of AE3.
      const c = [0, 0, 0];
      const index: Record<string, number> = { '₁': 0, '₀': 1, '₋₁': 2 };
      for (const [, k, l] of root.matchAll(/(\d*)α([₀₁₋]+)/g)) c[index[l]] = Number(k || 1);
      const form = 2 * (c[0] ** 2 + c[1] ** 2 + c[2] ** 2) - 4 * c[0] * c[1] - 2 * c[1] * c[2];
      expect(form, root).toBe(Number(norm.replace('−', '-')));
      expect(kind).toBe(form > 0 ? 'real' : form === 0 ? 'null' : 'imaginary');
      if (form >= 0) expect(mult).toBe('1');
    }
  expect([...seen].sort()).toEqual(['imaginary', 'null', 'real']);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('turning, boosting and flattening, and back by a double click', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/lightcone');
  await expect(page.getByText(/positive roots to height 26/)).toBeVisible();
  const { x, y } = await centre(page);
  await page.getByRole('button', { name: 'Boost' }).click();
  await expect(page).toHaveURL(/drag=boost/);
  // At rest as a double click leaves it: the picture had begun to rotate.
  await page.getByRole('checkbox', { name: 'Rotate' }).uncheck({ force: true });
  await page.mouse.dblclick(x, y);
  await page.mouse.move(5, 5);
  const rest = await standStill(page);

  // With shift held dragging does the other thing, here turning the camera.
  await page.keyboard.down('Shift');
  await drag(page, 90, 30);
  await page.keyboard.up('Shift');
  await expect(page.getByText(/Boosted by/)).toHaveCount(0);
  await changed(page, rest);

  await drag(page, 130, 0);
  // 130 pixels are a rapidity of one half: tanh 0.5 = 0.462.
  await expect(page.getByText('Boosted by rapidity 0.50, 0.462 of light speed')).toBeVisible();
  // However far it is dragged, the boost stays within the roots that were computed.
  for (let k = 0; k < 4; k++) await drag(page, 330, 0);
  const rapidity = Number(
    /rapidity ([\d.]+)/.exec(await page.getByText(/Boosted by/).innerText())![1],
  );
  expect(rapidity).toBeGreaterThan(1.8);
  expect(rapidity).toBeLessThanOrEqual(2.2);

  await page.mouse.dblclick(x, y);
  await expect(page.getByText(/Boosted by/)).toHaveCount(0);
  await page.mouse.move(5, 5);
  await restsAs(page, rest);

  // The disk: imaginary roots inside, and the real roots as mirrors named on hover.
  await slider(page, 'Flatten').fill('100');
  await expect(page).toHaveURL(/flat=100/);
  await atRest(page);
  let mirror = '';
  for (let dx = -200; dx <= 200 && !mirror.includes('real'); dx += 7) {
    await page.mouse.move(x + dx, y - 120);
    mirror = await tooltip(page);
  }
  expect(mirror).toContain('(β, β) = 2');
  const disk = await atRest(page);
  await drag(page, 60, 40);
  await expect(page.getByText(/Boosted by/)).toBeVisible();
  await changed(page, disk);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('cylinders, spheres and every kind of slice', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  // Affine: real roots round the null line, δ at height 6 for G2.
  await page.goto('/#G2+0/lightcone?height=12');
  await expect(page.getByText(/\(2, 3, 6\) round the null line · \d+ real, 2 null/)).toBeVisible();
  await page.getByRole('button', { name: 'Shear' }).click();
  await drag(page, 100, 0);
  await expect(page.getByText(/Sheared: the plane has moved by/)).toBeVisible();

  // Finite: the nine positive roots of B3, and no height to choose.
  await page.goto('/#B3/lightcone');
  await expect(
    page.getByText('(2, 3, 4) in Euclidean space · 9 real positive roots'),
  ).toBeVisible();
  await expect(slider(page, 'Height')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tilt' })).toBeVisible();

  // One slice of each kind in the list, down to those whose mirrors never meet.
  await page.goto('/#E8+2/lightcone');
  const items = page.getByRole('option');
  await expect(items.first()).toBeVisible();
  const kinds = await items.evaluateAll((els) =>
    els.map((el) => el.querySelector('[class*=meta]')!.textContent!),
  );
  for (const kind of new Set(kinds)) {
    const item = items.nth(kinds.indexOf(kind));
    const symbol = await item.locator('[class*=name]').evaluate((e) => e.firstChild!.textContent!);
    await item.click();
    await expect(page.getByText(`${symbol} `, { exact: false }).last()).toBeVisible();
    await expect(page.getByText(/real.* positive roots/)).toBeVisible();
    await page.waitForTimeout(150);
  }

  // Too few roots for three dimensions: the view says so.
  await page.goto('/#A2/lightcone');
  await expect(page.getByText(/span fewer than three dimensions/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});
