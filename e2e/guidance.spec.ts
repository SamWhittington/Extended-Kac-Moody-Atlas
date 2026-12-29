/** Every view explains itself, and every control says what it does on hover. */
import { expect, test } from '@playwright/test';

const VIEWS = [
  'roots',
  'disk',
  'billiard',
  'ball',
  'spectrum',
  'quantum',
  'honeycomb',
  'marbles',
  'glass',
  'lightcone',
  'modular',
  'toda',
  'cluster',
  'geode',
  'enamel',
  'knots',
  'films',
  'sponge',
  'pearls',
  'sky',
  'cosmologies',
  'monodromy',
  'landscape',
  'time',
  'lehmer',
];

for (const view of VIEWS) {
  test(`${view}: an explanation that folds away and stays folded`, async ({ page }) => {
    test.slow();
    await page.goto(`/#A1+2/${view}`);
    const about = page.locator('main [data-open] details');
    await expect(about).toHaveAttribute('open', '');
    await expect(about.locator('p').first()).toBeVisible();
    await about.locator('summary').click();
    await expect(about).not.toHaveAttribute('open');
    await page.reload();
    await expect(page.locator('main [data-open] details')).not.toHaveAttribute('open');
  });
}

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
  'A1+1/quantum?mode=mix',
  'G2+1/quantum?mode=packet',
  'G2+1/honeycomb',
  'G2+2/marbles',
  'E8/marbles',
  'A1+1/glass',
  'A1+1/lightcone',
  'E8+2/modular',
  'E8/toda?drop=mass',
  'A1+1/cluster',
  'C2+1/geode',
  'E8+1/enamel',
  'E8/knots',
  'F4/films',
  'E8/sponge',
  'G2+1/pearls',
  'A1+1/sky',
  'A1+1/cosmologies',
  'E8/monodromy?play=false',
  'A1+1/landscape',
  'A1+1/time',
  'E8/lehmer',
]) {
  test(`${url}: every visible control has a hover description`, async ({ page }) => {
    test.slow();
    await page.goto(`/#${url}`);
    await expect(page.locator('main [data-open]')).toBeVisible();
    await page.waitForTimeout(500);
    const bare = await page.evaluate(() =>
      [...document.querySelectorAll('button, summary, input, select, a, [role=button]')]
        .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
        .map((el) => el.textContent?.trim() || el.getAttribute('aria-label')),
    );
    expect(bare).toEqual([]);
  });
}
