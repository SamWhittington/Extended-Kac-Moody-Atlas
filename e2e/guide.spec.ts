/** The guide: the way there and back, every page with its figures, live pictures, and what it remembers. */
import { expect, test, type Page } from '@playwright/test';
import { none, PATIENT, watchErrors } from './picture';

const contents = (page: Page) => page.getByRole('navigation', { name: 'Contents' });

test('the atlas leads to the guide, and the guide back to the atlas', async ({ page }) => {
  await page.goto('/#E8+1/spectrum');
  await page.getByRole('link', { name: 'Learn' }).click();
  await expect(page).toHaveURL(/\/learn\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Learn the mathematics/);
  await page.getByRole('link', { name: 'Open the atlas' }).click();
  await expect(page.getByRole('button', { name: 'Root system' })).toBeVisible();
});

/** The chapters of the guide, in the order of its contents. */
for (let chapter = 0; chapter < 8; chapter++) {
  test(`chapter ${chapter + 1}: every page opens, and its figures draw`, async ({ page }) => {
    test.slow();
    const errors = watchErrors(page);
    await page.goto('/learn/');
    const links = contents(page).locator('section').nth(chapter).getByRole('link');
    expect(await links.count()).toBeGreaterThan(2);
    for (const link of await links.all()) {
      const title = (await link.textContent())!;
      await link.click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
      await expect(page.locator('.katex-error')).toHaveCount(0);
      for (const figure of await page.locator('[data-widget]').all()) {
        await figure.scrollIntoViewIfNeeded();
        await expect(figure.locator('svg, canvas, img, dl').first()).toBeVisible();
      }
      await expect(page.getByText('could not be drawn')).toHaveCount(0);
    }
    none(errors);
  });
}

test('a live picture starts in the page, follows its caption and stops', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/learn/#coxeter');
  const figure = page.locator('figure', { hasText: 'Thorold Gosset' });
  await figure.getByRole('button', { name: 'Start the live view' }).click();
  await expect(figure.getByText('240 roots')).toBeVisible(PATIENT);
  await figure.getByRole('button', { name: 'E₆', exact: true }).click();
  await expect(figure.getByText('72 roots')).toBeVisible(PATIENT);
  await expect(figure.getByRole('link', { name: 'Open in the atlas' })).toHaveAttribute(
    'href',
    '../#E6/roots',
  );
  await figure.getByRole('button', { name: 'Larger' }).click();
  await expect(figure.locator('[data-full=true]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(figure.locator('[data-full=true]')).toHaveCount(0);
  await figure.getByRole('button', { name: 'Stop' }).click();
  await expect(figure.locator('canvas')).toHaveCount(0);
  none(errors);
});

test('answers are remembered, and light roots on the first page', async ({ page }) => {
  await page.goto('/learn/#symmetry');
  const question = page.getByRole('region', { name: 'Question' });
  await question.getByRole('button', { name: 'A flip' }).click();
  await expect(question.getByRole('status')).toContainText('Have another go');
  await question.getByRole('button', { name: /that does nothing/ }).click();
  await expect(question.getByRole('status')).toContainText('You can check it above');
  await page.reload();
  await expect(contents(page).locator('[data-done=true]')).toHaveCount(1);
  await page.goto('/learn/');
  await expect(page.getByText(/^[1-9]\d* of 240 roots lit/)).toBeVisible(PATIENT);
});

test('the boxes with more detail open together', async ({ page }) => {
  await page.goto('/learn/#affine');
  const boxes = page.locator('details[data-kind=deep]');
  await expect(boxes.first()).not.toHaveAttribute('open');
  await page.getByRole('button', { name: /More detail/ }).click();
  for (const box of await boxes.all()) await expect(box).toHaveAttribute('open', '');
});

test('the search finds pages and terms without their accents', async ({ page }) => {
  await page.goto('/learn/');
  await page.getByRole('searchbox', { name: 'Search the guide' }).fill('poincare ball');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Poincaré ball');
});

test('on a phone the contents open over the page, and nothing is wider than it', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/learn/#roots');
  await page.getByRole('button', { name: 'Contents' }).click();
  await contents(page).getByRole('link', { name: 'Dynkin diagrams' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dynkin diagrams');
  await expect(contents(page)).toBeHidden();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(wide).toBeLessThanOrEqual(390);
});
