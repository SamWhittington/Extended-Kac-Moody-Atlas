/** The view 'Complex time', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, moves, none, picture, restsAs, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const panel = (page: Page) => page.locator('main [data-open]');
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const speed = (page: Page) => page.getByRole('slider', { name: 'Speed at the start' });

/** The middle of the part of the picture that the panel leaves free, and half its width. */
async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  const free = box.width - (box.width >= 1000 ? 314 : 0);
  return { x: box.x + free / 2, y: box.y + box.height / 2, w: free / 2 };
}

test('every kind of algebra has its solution, and what is said of it is so', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const ever = 'The solution lasts for ever, forwards and backwards';
  for (const [name, line, ...facts] of [
    ['A2', ever, 'Resonances 2, 3', 'the degrees of A₂', 'a finite sum of exponentials'],
    ['F4', ever, 'Resonances 2, 6, 8, 12'],
    ['A1+0', ever, 'Theta functions', 'repeats itself in two directions', 'No resonances'],
    ['D4(3)+0', ever, 'Theta functions'],
    ['A1+1', 'from t = −5.8466 to 4.3769', 'Resonances 2, ½ ± 3.01i, ½ ± 6.20i', 'not been proved'],
    [
      'A2+3',
      'The solution lasts from t = −5.',
      'one coefficient of the Weyl vector of the dual algebra vanishes',
    ],
    ['A2(2)+1', 'The solution lasts from t = −5.7842 to 3.9807', '½ ± 3.43i, ½ ± 6.46i'],
    ['E8+1', 'The solution lasts from t = −23.6218 to 42.2941', '…, ½ ± 38.82i'],
    ['A12+10', 'The solution lasts from t = −7.3198 to 6.1017', 'Where the poles crowd'],
  ]) {
    await page.goto(`/#${name}/time`);
    await expect(status(page), name).toContainText(line);
    for (const fact of facts) await expect(panel(page), name).toContainText(fact);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('another start: the poles flow to where they are then, and back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  const first = await atRest(page);
  await expect(button(page, 'Back')).toBeDisabled();
  await button(page, 'Shuffle').click();
  await expect(page).toHaveURL(/time\?start=1$/);
  await moves(page, first);
  await expect(status(page)).not.toContainText('4.3769');
  await changed(page, first);
  await button(page, 'Back').click();
  await expect(page).toHaveURL(/\/time$/);
  await expect(status(page)).toContainText('4.3769');
  await restsAs(page, first);
  // From rest, the past is the mirror image of the future.
  await speed(page).fill('0');
  await expect(page).toHaveURL(/speed=0/);
  await expect(status(page)).toContainText(/from t = −(\d\.\d{4}) to \1/);
  await changed(page, first);
  await speed(page).fill('100');
  await restsAs(page, first);
  none(errors);
});

test('the time under the pointer, the strongest wall and the pole nearby', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  await atRest(page);
  const { x, y, w } = await middle(page);
  // The ends of real time lie 0.86 of the way to the edges.
  const at = (t: number) => x + ((0.86 * (t + 0.7349)) / 5.1117) * w;
  await page.mouse.move(at(0), y);
  await expect(tooltip(page)).toContainText(/t = −?0\.0\d+ [+−] 0\.0\d+i/);
  await expect(tooltip(page)).toContainText(/e\(α(₁|₋₁), φ\) = (1\.0|0\.9)/);
  await page.mouse.move(at(4.9), y);
  await expect(tooltip(page)).toContainText('not reached');
  // Down the picture there is a pole sooner or later, named as long as the pointer is near it.
  await expect(async () => {
    for (let k = 20; k < 200; k += 9) {
      await page.mouse.move(at(-1.6), y - k);
      if (/pole of e\(α₀, φ\) at −1\.\d+ \+ \d/.test(await tooltip(page).innerText())) return;
    }
    throw new Error('no pole');
  }).toPass();
  none(errors);
});

test('drag, enlarge without end, and come back to the same picture', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  const home = await atRest(page);
  const { x, y, w } = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 160, y + 60, { steps: 4 });
  await page.mouse.up();
  await page.mouse.move(2, 2);
  await changed(page, home);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  // Into the end of real time: near it the largest wall is as high as the time left is short.
  await page.mouse.move(x + 0.8 * w, y);
  for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -1000);
  await page.mouse.move(2, 2);
  await changed(page, home);
  await page.mouse.move(x, y + 40);
  await expect(tooltip(page)).toContainText(/t = 4\.\d{5,}/);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  // And out, to where the wall of poles of E₁₀ comes into sight.
  await page.goto('/#E8+1/time');
  const near = await atRest(page);
  await page.mouse.move(x, y);
  for (let k = 0; k < 3; k++) await page.mouse.wheel(0, 500);
  await page.mouse.move(2, 2);
  await changed(page, near);
  none(errors);
});

/** The share of the clear part where the canvas shows something: the page behind it is not black. */
async function lit(page: Page): Promise<number> {
  const fade = (to: string) => canvas(page).evaluate((el, o) => (el.style.opacity = o), to);
  const shown = await picture(page);
  await fade('0');
  const bare = await picture(page);
  await fade('');
  return page.evaluate(
    async (pngs) => {
      const [a, b] = await Promise.all(
        pngs.map(async (png) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          const g = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
          g.drawImage(image, 0, 0);
          return g.getImageData(0, 0, image.width, image.height).data;
        }),
      );
      const apart = (i: number) => [0, 1, 2].reduce((d, k) => d + Math.abs(a[i + k] - b[i + k]), 0);
      let count = 0;
      for (let i = 0; i < a.length; i += 4) if (apart(i) > 12) count++;
      return (4 * count) / a.length;
    },
    [shown, bare].map((png) => png.toString('base64')),
  );
}

test('the picture cannot be lost in the dark beyond its edge', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  const home = await atRest(page);
  const { x, y, w } = await middle(page);
  // Enlarged with the pointer in the dark: about the nearest point of the picture.
  await page.mouse.move(x - w + 6, y);
  await expect(tooltip(page)).toContainText('not reached');
  for (let k = 0; k < 12; k++) {
    await page.mouse.wheel(0, -400);
    if (k % 4 === 3) {
      await atRest(page);
      expect(await lit(page)).toBeGreaterThan(0.15);
    }
  }
  await page.mouse.dblclick(x, y);
  await page.mouse.move(2, 2);
  await restsAs(page, home);
  // Pushed out to the side again and again.
  for (let k = 0; k < 4; k++) {
    await page.mouse.move(x - 250, y);
    await page.mouse.down();
    await page.mouse.move(x + 250, y, { steps: 5 });
    await page.mouse.up();
    expect(await lit(page)).toBeGreaterThan(0.08);
  }
  await atRest(page);
  expect(await lit(page)).toBeGreaterThan(0.1);
  // Deep in the edge another start carries it off: the view steps back until it is there again.
  await page.mouse.dblclick(x, y);
  await page.mouse.move(x - w + 6, y);
  for (let k = 0; k < 14; k++) await page.mouse.wheel(0, -400);
  await atRest(page);
  await button(page, 'Shuffle').click();
  await expect(status(page)).not.toContainText('4.3769');
  await atRest(page);
  expect(await lit(page)).toBeGreaterThan(0.08);
  none(errors);
});

test('the start is kept in the URL, across algebras, and nonsense in it is mended', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/time?start=3&speed=150');
  await atRest(page);
  await page.reload();
  await expect(panel(page)).toContainText('number 3');
  await expect(speed(page)).toHaveValue('150');
  const there = await atRest(page);
  await button(page, 'Finite').click();
  await expect(page).toHaveURL(/#G2\/time\?start=3&speed=150/);
  await expect(status(page)).toContainText('for ever');
  await expect(panel(page)).toContainText('Resonances 2, 6');
  await changed(page, there);
  // Back and forward keep to the algebra, and the picture still answers.
  await page.goto('/#G2/time');
  await expect(panel(page)).toContainText('number 0');
  const zero = await atRest(page);
  await page.goto('/#G2/time?start=2');
  await changed(page, zero);
  await page.goBack();
  await restsAs(page, zero);
  const { x, y } = await middle(page);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 900);
  await page.mouse.move(2, 2);
  await changed(page, zero);
  await page.mouse.move(x + 40, 100);
  await expect(tooltip(page)).toContainText('e(α');
  await page.goto('/#A2+1/time?start=123456789&speed=-7&colour=red');
  await expect(panel(page)).toContainText('number 9999');
  await expect(button(page, 'Shuffle')).toBeDisabled();
  await expect(speed(page)).toHaveValue('0');
  await expect(status(page)).toContainText('The solution');
  none(errors);
});

test('with reduced motion another start takes its place at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  const first = await atRest(page);
  await page.evaluate(() => {
    const seen = ((window as unknown as { seen: string[] }).seen = []) as string[];
    const line = document.querySelector('main [class*=status]')!;
    new MutationObserver(() => seen.push(line.textContent!)).observe(line, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
  await button(page, 'Shuffle').click();
  await changed(page, first);
  const seen = await page.evaluate(() => (window as unknown as { seen: string[] }).seen);
  expect(new Set(seen.map((s) => s.match(/from t = .*/)![0])).size).toBe(1);
  none(errors);
});

test('on a phone', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/time');
  await expect(status(page)).toContainText('from t = −5.8466 to 4.3769');
  const box = (await status(page).boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  // A line of walls, cut to the width, and a line for the times.
  expect(box.height).toBeLessThan(62);
  await expect(canvas(page).and(page.locator('[data-still]'))).toBeVisible({ timeout: 60_000 });
  const before = await picture(page);
  await page.getByRole('button', { name: 'Complex time' }).last().tap();
  await button(page, 'Shuffle').tap();
  await expect(page).toHaveURL(/start=1/);
  await page.getByRole('button', { name: 'Complex time' }).last().tap();
  await moves(page, before);
  none(errors);
  await context.close();
});
