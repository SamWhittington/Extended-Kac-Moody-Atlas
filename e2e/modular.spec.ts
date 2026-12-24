/** The Modular forms view: every control, with the numbers on screen against known values. */
import { expect, test, type Page } from '@playwright/test';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

const none = (errors: string[]) => expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
const main = (page: Page) => page.locator('main');
const picture = (page: Page) => page.getByRole('img', { name: /root lattice of/ });
const tip = (page: Page) => main(page).locator('[class*=tooltip]');
const status = (page: Page) => main(page).locator('[class*=status]');

/** The centre of the disk on the page, and its radius at zoom 1. */
async function disk(page: Page) {
  const box = (await picture(page).boundingBox())!;
  const free = box.width - 314;
  return {
    x: box.x + free / 2,
    y: box.y + box.height / 2,
    r: 0.46 * Math.min(free, box.height),
  };
}

/** The colour of the page at a point, as the user sees it. */
async function colourAt(page: Page, x: number, y: number): Promise<number[]> {
  const png = await page.screenshot({ clip: { x, y, width: 1, height: 1 } });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = document.createElement('canvas').getContext('2d')!;
    c.drawImage(image, 0, 0);
    return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, png.toString('base64'));
}

test('theta functions of finite, affine, extended and twisted algebras', async ({ page }) => {
  const errors = watchErrors(page);
  for (const [name, series, weight] of [
    ['E8', 'Θ = 1 + 240q + 2,160q² + 6,720q³ + …', 'Weight 4, level 1'],
    ['A2+0', 'Θ = 1 + 6q + 6q³ + 6q⁴ + …', 'Weight 1, level 3'],
    ['B4', 'Θ = 1 + 8q + 24q² + 32q³ + …', 'Weight 2, level 4'],
    ['E8+1', 'Θ = 1 + 240q + 2,160q² + 6,720q³ + …', 'Weight 4, level 1'],
    ['D4(3)+1', 'Θ = 1 + 6q + 6q³ + 6q⁴ + …', 'Weight 1, level 3'],
    ['A1+3', 'Θ = 1 + 8q + 12q² + 6q³ + …', 'Weight 3/2, level 12'],
  ]) {
    await page.goto(`/#${name}/modular`);
    await expect(status(page).getByText(series), name).toBeVisible();
    await expect(main(page).getByText(weight, { exact: true }), name).toBeVisible();
    await expect(picture(page).locator('canvas')).toBeVisible();
  }
  none(errors);
});

test('the value under the pointer is that of E₄, and has the colour of its phase', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/#E8/modular');
  await expect(status(page).getByText('Θ = 1 + 240q')).toBeVisible();
  const { x, y, r } = await disk(page);
  // On the ray upwards z = i s, q = z⁶ = −s⁶: E₄ is real there, and has a zero at q = −e^{−π√3}.
  const zero = Math.exp((-Math.PI * Math.sqrt(3)) / 6);
  await page.mouse.move(x, y - 0.9 * zero * r);
  await expect(tip(page)).toContainText(/∠ −?0\.\d°/);
  await page.mouse.move(x, y - 1.08 * zero * r);
  await expect(tip(page)).toContainText(/∠ −?1(80\.0|79\.\d)°/);
  // Cream or gold where Θ is positive, dark blue where it is negative.
  await page.mouse.move(5, 5);
  const [red, , blue] = await colourAt(page, Math.round(x + 0.2 * r), Math.round(y));
  expect(red).toBeGreaterThan(1.3 * blue);
  const below = await colourAt(page, Math.round(x), Math.round(y - 1.25 * zero * r));
  expect(below[2]).toBeGreaterThan(1.5 * below[0]);
  none(errors);
});

test('the character of E8 is the cube root of j, and its petals close up', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#E8/modular');
  await page.getByRole('button', { name: 'Character χ' }).click();
  await expect(page).toHaveURL(/form=character/);
  await expect(
    status(page).getByText('χ = q−1/3 (1 + 248q + 4,124q² + 34,752q³ + …)'),
  ).toBeVisible();
  await expect(main(page).getByText('The cube root of j')).toBeVisible();
  // q^{−1/3} closes up round the centre for multiples of 3 petals.
  const petals = page.getByRole('slider', { name: 'Petals' });
  await expect(petals).toHaveAttribute('step', '3');
  await petals.press('ArrowRight');
  await expect(page).toHaveURL(/petals=9/);
  // A1: q^{−1/24} only for 24.
  await page.goto('/#A1/modular?form=character');
  await expect(page.getByRole('slider', { name: 'Petals' })).toHaveValue('24');
  await expect(status(page).getByText('χ = q−1/24 (1 + 3q')).toBeVisible();
  none(errors);
});

test('the rosette: petals, enlarging the rim, turning, and back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8/modular');
  await expect(status(page).getByText('with q = z6')).toBeVisible();
  const { x, y, r } = await disk(page);
  const canvas = picture(page).locator('canvas');
  const shot = () => canvas.screenshot();
  // A sharp frame follows when the picture comes to rest: settled is the same for a while.
  let before = await shot();
  const same = async () => {
    await page.waitForTimeout(700);
    return before.equals((before = await shot()));
  };
  await expect.poll(same, { timeout: 15_000 }).toBe(true);
  // The wheel near the rim takes hold of it: far down, Im τ is small.
  await page.mouse.move(x + 0.985 * r * Math.cos(0.4), y - 0.985 * r * Math.sin(0.4));
  for (let k = 0; k < 8; k++) await page.mouse.wheel(0, -1000);
  await page.mouse.move(x + 0.9 * r * Math.cos(0.4), y - 0.9 * r * Math.sin(0.4));
  await expect(tip(page)).toContainText(/× 10⁻[⁵⁶⁷]i/);
  expect((await shot()).equals(before)).toBe(false);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(5, 5);
  await expect.poll(async () => (await shot()).equals(before), { timeout: 15_000 }).toBe(true);
  // Turned by a third with the shift key, the six petals change places but the picture does not.
  await page.keyboard.down('Shift');
  await page.mouse.move(x + 200, y);
  await page.mouse.down();
  await page.mouse.move(x + 140, y - 140, { steps: 4 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  none(errors);
});

test('the disk moves by isometries, for every kind of lattice', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A3+3/modular?picture=disk');
  await expect(status(page).getByText('Θ of A₃ ⊕ A₂, for A₃⁺³')).toBeVisible();
  await expect(page.getByRole('slider', { name: 'Petals' })).toHaveCount(0);
  const { x, y } = await disk(page);
  // The centre shows τ = i.
  await page.mouse.move(x, y);
  await expect(tip(page)).toContainText(/τ = −?0\.00\d\d \+ (1\.00|0\.99)\d\di/);
  for (let k = 0; k < 4; k++) {
    await page.mouse.move(x + 120, y + 60);
    await page.mouse.down();
    await page.mouse.move(x - 120, y - 40, { steps: 5 });
    await page.waitForTimeout(120);
    await page.mouse.up();
  }
  await page.mouse.move(x, y);
  await expect(tip(page)).toContainText(/τ = /);
  await expect(tip(page)).not.toContainText(/ 1\.00\d\di/);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(x + 1, y);
  await expect(tip(page)).toContainText(/ (1\.00|0\.99)\d\di/);
  none(errors);
});

test('every control is kept in the URL, and nonsense in it is mended', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#G2+3/modular');
  await expect(status(page).getByText('Θ of A₂ ⊕ A₂(3), for G₂⁺³')).toBeVisible();
  await expect(main(page).getByText(/its form multiplied by 3/)).toBeVisible();
  for (const [label, key] of [
    ['Mark the zeros', 'zeros'],
    ['Drift', 'drift'],
  ]) {
    await main(page).getByText(label, { exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${key}=true`));
    await main(page).getByText(label, { exact: true }).click();
    await expect(page).not.toHaveURL(new RegExp(key));
  }
  await page.getByRole('button', { name: 'Disk', exact: true }).click();
  await expect(page).toHaveURL(/picture=disk/);
  await page.getByRole('button', { name: 'Rosette' }).click();
  await expect(page).toHaveURL(/#G2\+3\/modular$/);
  await page.goto('/#A1+1/modular?petals=9999&picture=cube&form=');
  await expect(page.getByRole('slider', { name: 'Petals' })).toHaveValue('24');
  await expect(main(page).getByText('Jacobi’s θ₃(2τ)')).toBeVisible();
  none(errors);
});
