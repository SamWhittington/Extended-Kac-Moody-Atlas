/** The view 'Monodromy surfaces', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import { atRest, canvas, changed, moves, none, picture, restsAs, watchErrors } from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const angle = (page: Page) => page.getByRole('slider', { name: 'Angle' });
const turns = (page: Page) => page.getByRole('group', { name: 'number of turns' });
const loops = (page: Page) => page.getByRole('group', { name: 'Loop' }).getByRole('button');

/** The middle of the picture, clear of the panel. */
async function middle(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x + (box.width - 314) / 2, y: box.y + box.height / 2 };
}

test('says what every kind of algebra shows', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, count, ...texts] of [
    ['E8', 8, 'The surface of E₈: x³ + y⁵, genus 4, its edge the (3, 5) torus knot'],
    ['E7', 7, 'x³y + y³, genus 3, its edge the trefoil and a circle round which it winds 3 times'],
    ['A1', 1, 'x² + y², genus 0, its edge 2 circles, linked once', 'α₁ into itself'],
    ['A4', 4, 'x² + y⁵, genus 2, its edge the (2, 5) torus knot'],
    ['D4', 4, 'x²y + y³, genus 1, its edge 3 circles, any two linked once'],
    ['B3', 4, 'The surface of D₄', 'B₃ is the part of D₄ fixed by a symmetry of the diagram of D₄'],
    ['C3', 5, 'The surface of A₅', 'C₃ is the part of A₅ fixed'],
    ['F4', 6, 'The surface of E₆', 'F₄ is the part of E₆ fixed'],
    ['G2', 4, 'The surface of D₄', 'G₂ is the part of D₄ fixed'],
    ['E8+0', 8, 'The surface of E₈', 'The finite part of E₈⁽¹⁾ is E₈'],
    ['A2+10', 2, 'its edge the trefoil', 'The finite part of A₂⁺¹⁰ is A₂'],
    ['A4(2)+1', 3, 'The finite part of A₄⁽²⁾⁺¹ is B₂', 'B₂ is the part of A₃ fixed'],
  ] as [string, number, ...string[]][]) {
    await page.goto(`/#${name}/monodromy?play=false`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(loops(page), name).toHaveCount(count + 1);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('the angle and the turns, which carry a loop to other roots', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2/monodromy?play=false');
  const start = await atRest(page);
  await expect(status(page)).toContainText('One turn makes the loop of α₁ into α₁ + α₂');
  await angle(page).fill('100');
  await expect(page).toHaveURL(/angle=100/);
  await changed(page, start);
  const further = await atRest(page);
  await page.reload();
  await expect(angle(page)).toHaveValue('100');
  await restsAs(page, further);
  await angle(page).fill('360');
  await expect(status(page)).toContainText('After 1 turn the loop of α₁ has become α₁ + α₂');
  // The trefoil comes back after six turns, half of them for each sense of the loops.
  await angle(page).fill('0');
  const more = turns(page).getByRole('button', { name: 'increase number of turns' });
  for (let k = 0; k < 3; k++) await more.click();
  await expect(page).toHaveURL(/turns=3/);
  await expect(status(page)).toContainText('After 3 turns the loop of α₁ has become −α₁');
  for (let k = 0; k < 2; k++) await more.click();
  await expect(more).toBeDisabled();
  await turns(page).getByRole('button', { name: 'decrease number of turns' }).click();
  await expect(turns(page).locator('output')).toHaveText('4');
  // Another algebra starts again.
  await page.getByRole('button', { name: 'E₈ Gosset' }).click();
  await expect(page).toHaveURL(/#E8\/monodromy\?play=false$/);
  none(errors);
});

test('the loops of the simple roots', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A3/monodromy?play=false');
  const first = await atRest(page);
  await expect(loops(page)).toHaveText(['None', 'α₁', 'α₂', 'α₃']);
  await loops(page).nth(2).click();
  await expect(page).toHaveURL(/loop=2/);
  await expect(status(page)).toContainText('the loop of α₂ into −α₁');
  await changed(page, first);
  const second = await atRest(page);
  await toggle(page, 'All simple roots').click();
  await expect(page).toHaveURL(/all=true/);
  await changed(page, second);
  await toggle(page, 'All simple roots').click();
  await loops(page).nth(0).click();
  await expect(page).toHaveURL(/loop=0/);
  await expect(status(page)).not.toContainText('One turn');
  await loops(page).nth(1).click();
  await restsAs(page, first);
  none(errors);
});

test('turns by itself until it is held', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1/monodromy');
  await expect(status(page)).toContainText('genus 0');
  await moves(page, await picture(page));
  await expect.poll(async () => Number(await angle(page).inputValue())).toBeGreaterThan(0);
  await toggle(page, 'Turn by itself').click();
  await expect(page).toHaveURL(/play=false/);
  await expect(page).toHaveURL(/angle=\d+/);
  const held = await atRest(page);
  await toggle(page, 'Turn by itself').click();
  await expect(page).not.toHaveURL(/play=false/);
  await moves(page, held);
  // The slider takes it over.
  await angle(page).fill('30');
  await expect(page).toHaveURL(/play=false/);
  await expect(page).toHaveURL(/angle=30/);
  await atRest(page);
  none(errors);
});

test('turn it and the 3-sphere, zoom, and come back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A2/monodromy?play=false');
  const home = await atRest(page);
  const { x, y } = await middle(page);
  const drag = async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 40, { steps: 4 });
    await page.mouse.up();
  };
  await drag();
  await changed(page, home);
  const turned = await atRest(page);
  await page.keyboard.down('Shift');
  await drag();
  await page.keyboard.up('Shift');
  await changed(page, turned);
  const flowed = await atRest(page);
  await page.mouse.wheel(0, -400);
  await changed(page, flowed);
  await atRest(page);
  await page.mouse.dblclick(x, y);
  await restsAs(page, home);
  none(errors);
});

test('stands still for those who prefer it, and fits a phone', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/monodromy');
  await expect(status(page)).toContainText('The finite part of G₂⁺¹ is G₂');
  await expect(canvas(page)).toHaveAttribute('data-still', '', { timeout: 60_000 });
  const before = await picture(page);
  await page.getByRole('button', { name: 'Monodromy surfaces' }).last().click();
  await expect(toggle(page, 'Turn by itself').locator('input')).not.toBeChecked();
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  await toggle(page, 'Turn by itself').click();
  await moves(page, before);
  none(errors);
  await context.close();
});
