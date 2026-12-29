/** The menu of further views: opened, closed and used by pointer and by keyboard, at any width. */
import { expect, test, type Page } from '@playwright/test';

const VIEWS = [
  ['quantum', 'Quantum billiard'],
  ['honeycomb', 'Inside the honeycomb'],
  ['marbles', 'Marble packings'],
  ['glass', 'Stained glass'],
  ['lightcone', 'The light cone'],
  ['modular', 'Modular forms'],
  ['toda', 'Toda waves'],
  ['cluster', 'Cluster fans'],
  ['geode', 'The geode'],
  ['enamel', 'Gold and enamel'],
  ['knots', 'Coxeter knots'],
  ['films', 'Soap films'],
  ['sponge', 'Character sponges'],
  ['pearls', 'Pearls'],
  ['sky', 'Lattice sky'],
  ['cosmologies', 'Knotted cosmologies'],
  ['monodromy', 'Monodromy surfaces'],
  ['landscape', 'Potential landscape'],
  ['time', 'Complex time'],
  ['lehmer', 'Lehmer’s map'],
] as const;

const tabs = (page: Page) => page.getByRole('navigation', { name: 'Views' });
const gallery = (page: Page) => page.getByRole('group', { name: 'More views' });

test('the gallery opens every further view and names the one shown', async ({ page }) => {
  test.slow();
  await page.goto('/#A1+1/spectrum');
  let button = tabs(page).getByRole('button', { name: 'More views' });
  for (const [view, label] of VIEWS) {
    await button.click();
    await expect(gallery(page).getByRole('button')).toHaveCount(VIEWS.length);
    await gallery(page).getByRole('button', { name: label }).click();
    await expect(gallery(page)).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(`#A1\\+1/${view}$`));
    button = tabs(page).getByRole('button', { name: label });
    await expect(button).toBeVisible();
  }
  await tabs(page).getByRole('button', { name: 'Spectrum' }).click();
  await expect(tabs(page).getByRole('button', { name: 'More views' })).toBeVisible();
});

test('the gallery sorts its views by subject', async ({ page }) => {
  await page.goto('/#A1+1/spectrum');
  await tabs(page).getByRole('button', { name: 'More views' }).click();
  const subjects = gallery(page).getByRole('region');
  await expect(subjects.getByRole('heading')).toHaveText([
    'Reflection groups',
    'Roots and lattices',
    'Coxeter elements',
    'Physics',
  ]);
  const under = (subject: string) => gallery(page).getByRole('region', { name: subject });
  await expect(under('Reflection groups').getByRole('button', { name: 'Pearls' })).toBeVisible();
  await expect(under('Physics').getByRole('button', { name: 'Toda waves' })).toBeVisible();
});

test('the gallery closes on Escape and on a click elsewhere', async ({ page }) => {
  await page.goto('/#A1+1/spectrum');
  const button = tabs(page).getByRole('button', { name: 'More views' });
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(gallery(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(gallery(page)).toHaveCount(0);
  await expect(button).toBeFocused();
  await button.click();
  await page.getByRole('heading', { level: 1 }).click();
  await expect(gallery(page)).toHaveCount(0);
});

test('the views fit the bar and the gallery the screen at every width', async ({ page }) => {
  for (const width of [360, 390, 640, 641, 861, 1024, 1290, 1291, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/#D4(3)+1/spectrum');
    await tabs(page).getByRole('button', { name: 'More views' }).click();
    const box = (await gallery(page).boundingBox())!;
    expect(box.x, `${width}`).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${width}`).toBeLessThanOrEqual(width);
    expect(box.y + box.height, `${width}`).toBeLessThanOrEqual(800);
    const over = await page.evaluate(() => {
      const bar = document.querySelector('header')!;
      return bar.scrollWidth - bar.clientWidth;
    });
    expect(over, `${width}`).toBeLessThanOrEqual(0);
    // Every tab keeps its name for assistive technology when only its icon shows.
    await expect(tabs(page).getByRole('button', { name: 'Poincaré ball' })).toBeVisible();
    await page.keyboard.press('Escape');
  }
});
