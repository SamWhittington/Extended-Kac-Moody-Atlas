/** The view 'Marble packings', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, frames, restsAs, tooltip, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
/** Stop the rotation and go back to the start, by a double click beside the packing. */
async function stopped(page: Page): Promise<Buffer> {
  await toggle(page, 'Rotate').click();
  await atRest(page);
  const box = (await canvas(page).boundingBox())!;
  await page.mouse.dblclick(box.x + 30, box.y + 40);
  return atRest(page);
}

test('packs balls, disks or a lattice, as the algebra is', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['G2+2', 'W[3, 3, 3, 6] packs balls in space', 'marbles'],
    ['A1+2', 'W[3, 3, ∞] packs disks on a sphere', 'hollows'],
    [
      'E8',
      'the translations in W(E₈⁽¹⁾), of dimension 8',
      'touches 240 others, 12 of them in the slice',
    ],
    ['D4+0', 'the translations in W(D₄⁽¹⁾), of dimension 4', 'touches 24 others'],
    ['G2+0', 'the translations in W(G₂⁽¹⁾), of dimension 2', 'touches 6 others'],
  ]) {
    await page.goto(`/#${name}/marbles`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  await page.goto('/#A1+1/marbles');
  await expect(page.getByText(/This algebra has rank 3/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('cut, engraving, zoom and turning', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2+2/marbles');
  const home = await stopped(page);
  await page.getByRole('slider', { name: 'Cut open' }).fill('0');
  await expect(page).toHaveURL(/cut=0/);
  await changed(page, home);
  await page.getByRole('slider', { name: 'Cut open' }).fill('50');
  await expect(page).toHaveURL(/#G2\+2\/marbles$/);
  await toggle(page, 'Engraving').click();
  await expect(page).toHaveURL(/engraved=false/);
  await changed(page, home);
  await toggle(page, 'Engraving').click();
  await restsAs(page, home);
  const box = (await canvas(page).boundingBox())!;
  const [x, y] = [box.x + (box.width - 314) / 2, box.y + box.height / 2];
  await page.mouse.move(x - 120, y + 60);
  for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -500);
  await changed(page, home);
  const deep = await atRest(page);
  await page.mouse.down();
  await page.mouse.move(x - 60, y + 90, { steps: 4 });
  await page.mouse.up();
  await changed(page, deep);
  await page.mouse.dblclick(x, y);
  await page.mouse.move(box.x + 30, box.y + 40);
  await restsAs(page, home);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('a click turns the packing inside out, and the shell is kept in the link', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  // A group with two spacelike weights: marbles of two kinds.
  await page.goto('/#C2+2/marbles?group=1');
  await expect(status(page)).toContainText('W[3, 4, 4, 4] packs balls in space');
  const shells = page.getByRole('group', { name: 'Outer shell' }).getByRole('button');
  await expect(shells).toHaveCount(2);
  await expect(shells.first()).toHaveAttribute('aria-pressed', 'true');
  const names = await shells.allInnerTexts();
  await page.getByRole('group', { name: 'Colour' }).getByRole('button', { name: 'Weight' }).click();
  await expect(page).toHaveURL(/colour=kind/);
  for (const name of names) await expect(status(page)).toContainText(`W·${name}`);
  const home = await stopped(page);

  // Look for a marble of the other kind, by its name on hover.
  const box = (await canvas(page).boundingBox())!;
  const [cx, cy] = [box.x + (box.width - 314) / 2, box.y + box.height / 2];
  const tip = page.locator('main [class*=tooltip]');
  let found: [number, number] | null = null;
  for (let dy = -240; dy <= 240 && !found; dy += 30) {
    for (let dx = -240; dx <= 240 && !found; dx += 30) {
      await page.mouse.move(cx + dx, cy + dy);
      await frames(page); // or the marble named may still be the one before
      if ((await tooltip(page)).includes(names[1])) found = [cx + dx, cy + dy];
    }
  }
  expect(found).not.toBeNull();
  await expect(tip).toContainText(
    /the image of the weight by a word of length \d+|the weight itself/,
  );
  await page.mouse.click(...found!);
  await expect(page).toHaveURL(/shell=1/);
  await expect(shells.nth(1)).toHaveAttribute('aria-pressed', 'true');
  await changed(page, home);
  await shells.first().click();
  await expect(page).not.toHaveURL(/shell=/);
  await page.mouse.move(box.x + 30, box.y + 40);
  await restsAs(page, home);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the slice moves through a lattice of more than three dimensions', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8/marbles');
  const start = await stopped(page);
  await page.getByRole('slider', { name: 'Slice' }).fill('35');
  await expect(page).toHaveURL(/slice=35/);
  await changed(page, start);
  await toggle(page, 'Glide').click();
  await expect(page).not.toHaveURL(/slice=35/);
  // Taking hold of the slider ends the glide.
  await page.getByRole('slider', { name: 'Slice' }).fill('0');
  await expect(page.getByRole('checkbox', { name: 'Glide' })).not.toBeChecked();
  await restsAs(page, start);
  // Three dimensions or fewer are seen whole: there is no slice to move.
  await page.goto('/#A3+0/marbles');
  await expect(status(page)).toContainText('Each marble touches 12 others');
  await expect(page.getByRole('slider', { name: 'Slice' })).toHaveCount(0);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('every control says what it does, on a phone too', async ({ browser }) => {
  test.slow();
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    const errors = watchErrors(page);
    await page.goto('/#C2+2/marbles?group=1');
    await expect(status(page)).toContainText('packs balls in space');
    await expect(canvas(page)).toBeVisible();
    const bare = await page.evaluate(() =>
      [...document.querySelectorAll('main button, main input, main summary')]
        .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
        .map((el) => el.textContent || el.getAttribute('aria-label')),
    );
    expect(bare).toEqual([]);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
    expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
    await context.close();
  }
});
