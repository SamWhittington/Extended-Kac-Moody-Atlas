/** Every view explains itself, and every control says what it does on hover. */
import { expect, test } from '@playwright/test';

const VIEWS = ['roots', 'disk', 'billiard', 'ball', 'spectrum'];

// Software GL in the test browser can keep the page busy for seconds after the ball view.
const LOAD = { timeout: 15_000 };

test('every view has an explanation that folds away and stays folded', async ({ page }) => {
  test.slow();
  for (const view of VIEWS) {
    await page.goto(`/#A1+2/${view}`);
    const about = page.locator('main [data-open] details');
    await expect(about, view).toHaveAttribute('open', '', LOAD);
    await expect(about.locator('p').first()).toBeVisible();
    await about.locator('summary').click();
    await expect(about).not.toHaveAttribute('open');
    await page.reload();
    await expect(page.locator('main [data-open] details'), view).not.toHaveAttribute('open', LOAD);
  }
});

test('every visible control has a hover description', async ({ page }) => {
  test.slow();
  for (const url of [
    'E8/roots',
    'A1+1/roots?layout=force2d',
    'A2+0/roots',
    'A1+2/disk?mode=graph&axis=true&billiard=true',
    'G2+1/disk?mode=graph',
    'A1+1/billiard?start=axis',
    'E8+1/ball?axis=true',
    'A3+1/spectrum',
    'D4(3)+1/spectrum',
  ]) {
    await page.goto(`/#${url}`);
    await expect(page.locator('main [data-open]'), url).toBeVisible(LOAD);
    await page.waitForTimeout(500);
    const bare = await page.evaluate(() =>
      [...document.querySelectorAll('button, summary, input, select, a, [role=button]')]
        .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
        .map((el) => el.textContent?.trim() || el.getAttribute('aria-label')),
    );
    expect(bare, url).toEqual([]);
  }
});
