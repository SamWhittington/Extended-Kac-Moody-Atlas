/** The Toda waves view: every control, the masses against known values, and the waves themselves. */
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
const status = (page: Page) => main(page).locator('[class*=status]');
const picture = (page: Page) => page.getByRole('img', { name: /Waves of the Toda/ });
const masses = (page: Page) =>
  page.getByRole('group', { name: 'Particles' }).locator('output').allInnerTexts();

const timeOf = async (page: Page) =>
  Number(/t = ([\d.]+)/.exec(await status(page).innerText())![1]);
const reaches = (page: Page, t: number) =>
  expect.poll(() => timeOf(page), { timeout: 40_000 }).toBeGreaterThan(t);

/** The brightness of the picture along the row through its middle, from the centre leftwards. */
async function profile(page: Page): Promise<{ light: number[]; unit: number }> {
  const box = (await picture(page).boundingBox())!;
  const free = box.width - 314;
  const png = await page.screenshot({
    clip: {
      x: box.x,
      y: Math.round(box.y + box.height / 2),
      width: Math.round(free / 2),
      height: 1,
    },
  });
  const light = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const c = document.createElement('canvas');
    c.width = image.width;
    const g = c.getContext('2d')!;
    g.drawImage(image, 0, 0);
    const { data: px } = g.getImageData(0, 0, image.width, 1);
    return Array.from({ length: image.width }, (_, i) =>
      Math.max(...px.subarray(4 * i, 4 * i + 3)),
    );
  }, png.toString('base64'));
  // 27 units fit across the smaller side.
  return { light: light.reverse(), unit: Math.min(free, box.height) / 27 };
}

test('the masses of finite, affine, twisted and extended algebras', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8/toda');
  // Zamolodchikov's, over the lightest.
  await expect(status(page)).toContainText('8 fields of E₈');
  expect(await masses(page)).toEqual([
    '1.0000',
    '1.6180',
    '1.9890',
    '2.4049',
    '2.9563',
    '3.2183',
    '3.8912',
    '4.7834',
  ]);
  await expect(main(page).getByText('The golden ratio')).toBeVisible();
  await page.goto('/#A3+0/toda');
  // 2 sin(πa/4): 1, √2, 1.
  await expect(status(page)).toContainText('3 fields of A₃⁽¹⁾');
  expect(await masses(page)).toEqual(['1.0000', '1.0000', '1.4142']);
  await page.goto('/#A4(2)+0/toda');
  await expect(status(page)).toContainText('2 fields of A₄⁽²⁾');
  expect(await masses(page)).toEqual(['1.0000', '1.6180']);
  await page.goto('/#A2+1/toda');
  await expect(status(page)).toContainText('4 fields of A₂⁺¹');
  // The squared masses 0.51880, 2.3111, 3 and 4.1701 of (A₂)₋₂.
  expect(await masses(page)).toEqual(['1.0000', '2.1106', '2.4047', '2.8351']);
  await expect(main(page).getByText('This is their theory (A₂)₋₂')).toBeVisible();
  await expect(main(page).getByText(/one mode has m² = −0\.709/)).toBeVisible();
  none(errors);
});

test('a drop spreads at the speed of light, and no faster', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8/toda?drop=mass&speed=300');
  await expect(status(page)).toContainText('drops of m₁ = 0.9227');
  await reaches(page, 6);
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(page).toHaveURL(/play=false/);
  await page.waitForTimeout(300);
  const t = await timeOf(page);
  const { light, unit } = await profile(page);
  const lit = light.map((x) => x > 70);
  const front = lit.lastIndexOf(true) / unit;
  // The drop itself is about one unit wide.
  expect(front).toBeGreaterThan(t - 0.9);
  expect(front).toBeLessThan(t + 1.2);
  // Time stands still.
  await page.waitForTimeout(400);
  expect(await timeOf(page)).toBe(t);
  await page.getByRole('button', { name: 'Play' }).click();
  await reaches(page, t + 0.3);
  none(errors);
});

test('drops fall where one clicks, and the start comes back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2/toda?play=false');
  await expect(status(page)).toContainText('2 fields of G₂');
  // Begun while held still, the first drops have already met.
  await expect.poll(() => timeOf(page), { timeout: 20_000 }).toBeGreaterThan(6);
  const box = (await picture(page).boundingBox())!;
  const at = { x: Math.round(box.x + 90), y: Math.round(box.y + 90) };
  const spot = () =>
    page.screenshot({ clip: { x: at.x - 12, y: at.y - 12, width: 24, height: 24 } });
  const before = await spot();
  expect(before.equals(await spot())).toBe(true);
  await page.mouse.click(at.x, at.y);
  await expect.poll(async () => (await spot()).equals(before)).toBe(false);
  await page.mouse.dblclick(at.x + 400, at.y + 300);
  await expect.poll(async () => (await spot()).equals(before), { timeout: 20_000 }).toBe(true);
  await page.getByRole('button', { name: 'Play' }).click();
  // Drawing with the pointer leaves a trail.
  await page.mouse.move(at.x, at.y + 200);
  await page.mouse.down();
  await page.mouse.move(at.x + 300, at.y + 260, { steps: 10 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Restart' }).click();
  await expect.poll(() => timeOf(page)).toBeLessThan(4);
  none(errors);
});

test('drops along roots and particles, and the speed, are kept in the URL', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+2/toda');
  await expect(status(page)).toContainText('5 fields of C₂⁺²');
  await page.getByRole('button', { name: 'Root', exact: true }).click();
  await expect(page).toHaveURL(/drop=root/);
  const root = page.getByRole('slider', { name: 'Root' });
  await expect(root).toHaveAttribute('max', '5');
  await root.press('End');
  await expect(status(page)).toContainText('drops along β');
  await expect(page).toHaveURL(/which=5/);
  await page.getByTitle(/^Drop the particle of mass m₃ /).click();
  await expect(page).toHaveURL(/drop=mass/);
  await expect(status(page)).toContainText('drops of m₃');
  await page.getByRole('slider', { name: 'Speed' }).press('ArrowRight');
  await expect(page).toHaveURL(/speed=120/);
  // Nonsense in the URL is mended.
  await page.goto('/#A1/toda?drop=nothing&which=99&speed=99999');
  await expect(status(page)).toContainText('1 field of A₁');
  await expect(page.getByRole('slider', { name: 'Speed' })).toHaveValue('300');
  none(errors);
});

test('where less motion is asked for, the waves stand still until let go', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#B3/toda');
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
  await expect.poll(() => timeOf(page), { timeout: 20_000 }).toBeGreaterThan(6);
  await page.getByRole('button', { name: 'Play' }).click();
  await reaches(page, 6.8);
  none(errors);
  await context.close();
});
