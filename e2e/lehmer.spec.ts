/** The view 'Lehmer’s map', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  canvas,
  changed,
  moves,
  none,
  PATIENT,
  picture,
  restsAs,
  tooltip,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const button = (page: Page, name: string) =>
  page.locator('main').getByRole('button', { name, exact: true });
const slider = (page: Page) => page.getByRole('slider', { name: 'Steps' });

/** A point of the canvas, from the middle of the globe in shares of its radius. */
async function onGlobe(page: Page, x: number, y: number) {
  const box = (await canvas(page).boundingBox())!;
  const free = box.width - 314;
  const radius = 0.45 * Math.min(free, box.height);
  return [box.x + free / 2 + x * radius, box.y + box.height / 2 - y * radius] as const;
}

/** Moves the pointer off the globe, so that no tooltip is in the picture. */
const aside = async (page: Page) => page.mouse.move(...(await onGlobe(page, -1.1, 1.05)));

async function open(page: Page, hash: string) {
  await page.goto(`/#${hash}`);
  await expect(status(page)).toBeVisible(PATIENT);
  await aside(page);
  return atRest(page);
}

test('says what the map of every kind of algebra is', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const other = 'has no such map: blown-up planes have the diagrams Eₘ. Shown is E₁₀';
  for (const [name, ...texts] of [
    ['A4', 'E₄ = A₄: f has order 5, the Coxeter number'],
    ['D5', 'E₅ = D₅: f has order 8', 'plane 1 of 4', 'each step leads on to the next'],
    ['E8', 'E₈: f has order 30', 'plane 1 of 15'],
    ['E8+0', 'E₉ = E₈⁽¹⁾: entropy 0, each cubic of a pencil goes to itself'],
    ['E8+1', 'E₁₀ = E₈⁺¹: λ = 1.176281, Lehmer’s number · entropy log λ = 0.1624'],
    ['E8+3', 'E₁₂ = E₈⁺³: λ = 1.261231, a Salem number of degree 10'],
    ['E8+10', 'E₁₉ = E₈⁺¹⁰: λ = 1.318198'],
    ['G2', `G₂ ${other}`],
    ['A1+0', `A₁⁽¹⁾ ${other}`],
    ['E7+1', `E₇⁺¹ ${other}`],
    ['A2(2)+1', `A₂⁽²⁾⁺¹ ${other}`, 'λ = 1.176281'],
  ]) {
    await page.goto(`/#${name}/lehmer`);
    for (const text of texts) await expect(status(page), name).toContainText(text, PATIENT);
    await expect(canvas(page)).toBeVisible();
  }
  none(errors);
});

test('walks along the series by changing the algebra', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  let before = await open(page, 'B3/lehmer');
  const more = button(page, 'increase number of points');
  const fewer = button(page, 'decrease number of points');
  await more.click();
  await expect(page).toHaveURL(/#E8\+2\/lehmer$/);
  await expect(status(page)).toContainText('E₁₁ = E₈⁺²: λ = 1.230391');
  await aside(page);
  await changed(page, before);
  for (const [url, text] of [
    [/#E8\+1\/lehmer$/, 'E₁₀'],
    [/#E8\+0\/lehmer$/, 'E₉'],
    [/#E8\/lehmer$/, 'E₈: f has order 30'],
    [/#E7\/lehmer$/, 'E₇: f has order 18'],
    [/#E6\/lehmer$/, 'E₆: f has order 12'],
    [/#D5\/lehmer$/, 'E₅ = D₅'],
    [/#A4\/lehmer$/, 'E₄ = A₄'],
  ] as const) {
    await fewer.click();
    await expect(page).toHaveURL(url);
    await expect(status(page)).toContainText(text, PATIENT);
  }
  await expect(fewer).toBeDisabled();
  // The cubic that is taken to itself is not real here.
  await expect(toggle(page, 'Cubic').locator('input')).toBeDisabled();
  before = await atRest(page);
  await more.click();
  await aside(page);
  await changed(page, before);
  await page.goto('/#E8+10/lehmer');
  await expect(status(page)).toContainText('E₁₉');
  await expect(more).toBeDisabled();
  none(errors);
});

test('a click drops ink that runs by itself, and it can be stepped and wiped away', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  const clean = await open(page, 'E8+1/lehmer');
  await expect(button(page, 'Wipe')).toBeDisabled();
  const click = async (x: number, y: number) => page.mouse.click(...(await onGlobe(page, x, y)));
  await click(0.1, 0.05);
  await expect(page).toHaveURL(/ink=\d+/);
  const first = /ink=(\d+)/.exec(page.url())![1];
  await expect(status(page)).toContainText('Step 2', PATIENT);
  // Another click starts anew at its place, and goes on.
  await click(-0.4, 0.3);
  await expect(page).not.toHaveURL(new RegExp(`ink=${first}`));
  await expect(status(page)).toContainText('Step 1', PATIENT);
  await button(page, 'Pause').click();
  await aside(page);
  let before = await atRest(page);
  const step = async (act: () => Promise<unknown>, url: RegExp) => {
    await act();
    await expect(page).toHaveURL(url);
    await aside(page);
    await changed(page, before);
    before = await atRest(page);
  };
  await step(() => slider(page).fill('6'), /ink=\d+&steps=6$/);
  await expect(page.locator('main')).toContainText('6 of 30');
  await expect(status(page)).toContainText('Step 6');
  await step(() => button(page, 'Backwards').click(), /steps=6&run=backwards$/);
  await step(() => button(page, 'Wipe').click(), /lehmer\?run=backwards$/);
  await restsAs(page, clean);
  await page.goto('/#E8+1/lehmer?ink=2256707&steps=6&run=backwards');
  await page.reload();
  await expect(slider(page)).toHaveValue('6');
  await expect(button(page, 'Backwards')).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'Wipe')).toBeEnabled();
  await expect(status(page)).toContainText('Step 6');
  none(errors);
});

test('the map runs by itself, and one of finite order brings all points back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const clean = await open(page, 'D5/lehmer');
  await button(page, 'Play').click();
  await expect(page).toHaveURL(/ink=\d+/);
  await moves(page, clean);
  await expect(status(page)).toContainText('Step 1 of 8', PATIENT);
  await expect(status(page)).toContainText('plane 2 of 4');
  await expect(status(page)).toContainText('f⁴ is an involution', PATIENT);
  await expect(status(page)).toContainText('plane 1 of 4');
  await expect(status(page)).toContainText('After 8 steps every point is back', PATIENT);
  // And round again.
  await expect(status(page)).toContainText('Step 1 of 8', PATIENT);
  await button(page, 'Pause').click();
  const at = await slider(page).inputValue();
  await atRest(page);
  await expect(slider(page)).toHaveValue(at);
  await page.goto('/#E7/lehmer?steps=9');
  await expect(status(page)).toContainText('f⁹ is the Geiser involution');
  await page.goto('/#E8/lehmer?steps=15');
  await expect(status(page)).toContainText('f¹⁵ is the Bertini involution');
  none(errors);
});

test('names the points, draws the cubic, and tells what the map does at a star', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  let before = await open(page, 'E8+0/lehmer');
  const name = (text: string) =>
    page.locator('main [role=img] span', { hasText: new RegExp(`^${text}$`) });
  await toggle(page, 'Names').click();
  await expect(page).toHaveURL(/names=true/);
  await expect(name('p₄')).toBeVisible();
  const star = async (text: string) => {
    // The names stand to the right of the stars and above them.
    const box = (await name(text).boundingBox())!;
    await page.mouse.move(box.x - 9, box.y + 22);
  };
  await star('p₄');
  await expect.poll(() => tooltip(page)).toContain('p₄ = (0.2500, −0.2500)');
  expect(await tooltip(page)).toContain('f crushes the line p₁p₂ to it');
  expect(await tooltip(page)).toContain('f takes it to p₅');
  await star('p₃');
  await expect.poll(() => tooltip(page)).toContain('p₃ = (0 : 1 : 0), at infinity');
  expect(await tooltip(page)).toContain('f opens it into the line p₂p₃');
  expect(await tooltip(page)).toContain('p₆, a direction at p₃');
  await toggle(page, 'Names').click();
  await aside(page);
  await restsAs(page, before);
  before = await atRest(page);
  await toggle(page, 'Cubic').click();
  await expect(page).toHaveURL(/cubic=true/);
  await aside(page);
  await changed(page, before);
  none(errors);
});

test('turns and zooms under the hand, and a double-click takes it back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  const home = await open(page, 'E8+1/lehmer?ink=2256707&steps=2');
  const [x, y] = await onGlobe(page, 0.2, -0.1);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 110, y + 50, { steps: 5 });
  await page.mouse.up();
  await aside(page);
  await changed(page, home);
  const turned = await atRest(page);
  await page.mouse.move(x, y);
  for (let k = 0; k < 6; k++) await page.mouse.wheel(0, -300);
  await aside(page);
  await changed(page, turned);
  // A drag drops no ink. A double-click takes back that of its first click, which stays at rest …
  await page.mouse.dblclick(x, y);
  await aside(page);
  await expect(button(page, 'Play')).toBeVisible();
  await restsAs(page, home);
  await expect(page).toHaveURL(/ink=2256707&steps=2$/);
  // … or goes on if it was running.
  await button(page, 'Play').click();
  await expect(status(page)).toContainText('Step 3', PATIENT);
  await page.mouse.dblclick(x, y);
  await expect(button(page, 'Pause')).toBeVisible();
  await expect(page).toHaveURL(/ink=2256707&steps=\d/);
  none(errors);
});

test('every control says what it does', async ({ page }) => {
  await page.goto('/#E8+1/lehmer');
  await expect(status(page)).toBeVisible();
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
});

test('for those who ask for less motion the steps change without a transition', async ({
  browser,
}) => {
  test.slow();
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  const errors = watchErrors(page);
  const before = await open(page, 'E8+1/lehmer?ink=2256707');
  await slider(page).fill('3');
  await aside(page);
  await changed(page, before);
  const after = await atRest(page);
  await page.waitForTimeout(400);
  expect((await picture(page)).equals(after)).toBe(true);
  // Ink that is dropped waits until it is told to run.
  await page.mouse.click(...(await onGlobe(page, -0.3, 0.2)));
  await expect(page).not.toHaveURL(/steps=/);
  await page.waitForTimeout(900);
  await expect(page).not.toHaveURL(/steps=/);
  await expect(button(page, 'Play')).toBeVisible();
  none(errors);
  await context.close();
});

test('on a phone the globe fits the screen, turns under a finger and takes ink', async ({
  browser,
}) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#E8/lehmer');
  await expect(status(page)).toContainText('E₈: f has order 30');
  const still = () => expect(canvas(page)).toHaveAttribute('data-still', '', PATIENT);
  await still();
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  const shot = () => page.screenshot({ clip: { x: 0, y: 270, width: 390, height: 350 } });
  let before = await shot();
  await page.touchscreen.tap(200, 480);
  await expect(page).toHaveURL(/ink=\d+/);
  await expect.poll(async () => (await shot()).equals(before), PATIENT).toBe(false);
  await still();
  before = await shot();
  await page.mouse.move(195, 420);
  await page.mouse.down();
  await page.mouse.move(260, 440, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await shot()).equals(before), PATIENT).toBe(false);
  none(errors);
  await context.close();
});
