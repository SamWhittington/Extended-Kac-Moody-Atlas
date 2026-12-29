/** What is laid over a picture: clear of the panel, and within the window at any size. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { atRest, canvas } from './picture';

const SIZES = [
  [700, 600],
  [1024, 768],
  [1100, 700],
  [1440, 900],
];

const box = async (of: Locator) => {
  const { x, y, width, height } = (await of.boundingBox())!;
  return { left: x, top: y, right: x + width, bottom: y + height };
};
const panel = (page: Page) => page.locator('main [data-open]');

test('the status and the hints stand under one another, beside the panel', async ({ page }) => {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto('/#E8+1/roots');
    await expect(page.locator('main [class*=status]')).toBeVisible();
    const status = await box(page.locator('main [class*=status]'));
    const hints = await box(page.locator('main [class*=hints]'));
    const { left } = await box(panel(page));
    expect(status.bottom, `${width}`).toBeLessThanOrEqual(hints.top);
    expect(Math.max(status.right, hints.right), `${width}`).toBeLessThanOrEqual(left);
    expect(hints.bottom, `${width}`).toBeLessThanOrEqual(height);
  }
});

test('a tooltip stays in the picture and off the panel', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.goto('/#A3/enamel');
    await atRest(page);
    const stage = await box(canvas(page));
    const { left } = await box(panel(page));
    const [x, y] = [(stage.left + left) / 2, (stage.top + stage.bottom) / 2];
    for (const [dx, dy] of [
      [-70, 0],
      [70, 0],
      [0, 90],
    ]) {
      await page.mouse.move(x + dx, y + dy);
      const tip = page.locator('main [class*=tooltip]');
      await expect(tip).toBeVisible();
      const at = await box(tip);
      expect(at.left, `${width}`).toBeGreaterThan(stage.left);
      expect(at.right, `${width}`).toBeLessThan(left);
      expect(at.bottom, `${width}`).toBeLessThan(stage.bottom);
    }
  }
  await context.close();
});
