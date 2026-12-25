/** The view 'The geode', driven as a user would. */
import { expect, test, type Page } from '@playwright/test';
import {
  atRest,
  canvas,
  changed,
  clear,
  frames,
  moves,
  none,
  restsAs,
  watchErrors,
} from './picture';

const status = (page: Page) => page.locator('main [class*=status]');
const tooltip = (page: Page) => page.locator('main [class*=tooltip]');
const toggle = (page: Page, name: string) => page.locator('main label', { hasText: name });
const slider = (page: Page, name: string) => page.getByRole('slider', { name });
const button = (page: Page, group: string, name: string) =>
  page.getByRole('group', { name: group }).getByRole('button', { name, exact: true });

/** Moves the pointer off the ball, so that no tooltip is in the picture. */
const aside = (page: Page) => page.mouse.move(360, 70);

test('shows the cells of every kind of algebra', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, ...texts] of [
    ['E8', '8 truncated octahedra', '24 cubes', '192 chambers fill the 3-sphere'],
    ['F4', '24 truncated cuboctahedra', 'W[3, 4, 3] acting on the 3-sphere', '1,152 chambers'],
    ['A3+0', 'truncated octahedra', 'W[(3, 3, 3, 3)] acting on Euclidean 3-space'],
    ['C2+1', 'truncated square tilings', 'W[3, 4, 4] acting on hyperbolic 3-space', '0.076330'],
    ['G2+1', 'dodecagonal prisms', 'W[3, 3, 6]', 'chambers of volume 0.042289'],
    ['A1+2', 'tilings of a hyperbolic plane', 'W[3, 3, ∞]'],
    ['G2+0', 'dodecagonal columns', 'acting along a plane of Euclidean 3-space'],
    ['A1+1', 'columns without end', 'W(2, 3, ∞) acting along a plane of hyperbolic 3-space'],
    ['B3', 'cones over octagons', 'W(2, 3, 4) acting about a point of Euclidean 3-space'],
    ['D4(3)+1', 'dodecagonal prisms', 'W[3, 3, 6]'],
  ]) {
    await page.goto(`/#${name}/geode`);
    for (const text of texts) await expect(status(page), name).toContainText(text);
    await expect(canvas(page)).toBeVisible();
  }
  for (const [name, reason] of [
    ['A2', /this algebra has two/],
    ['A1', /this algebra has one/],
    ['A1+0', /at least three independent roots/],
  ] as const) {
    await page.goto(`/#${name}/geode`);
    await expect(page.getByText(reason)).toBeVisible();
  }
  none(errors);
});

/** The colours of the legend by the noun that names each cell in the tooltip. */
const legend = (page: Page) =>
  status(page)
    .locator('[class*=legend] > span')
    .evaluateAll((els) =>
      els.map((el) => ({
        text: el.textContent!,
        colour: getComputedStyle(el.querySelector('i')!).backgroundColor.match(/\d+/g)!.map(Number),
      })),
    );

const NOUNS: Record<string, string> = {
  'Truncated cuboctahedron': 'truncated cuboctahedra',
  'Truncated square tiling': 'truncated square tilings',
  'Octagonal prism': 'octagonal prisms',
  'Hexagonal prism': 'hexagonal prisms',
};

test('names under the pointer the cell whose colour is seen there', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+1/geode?mirrors=false');
  await expect(status(page)).toContainText('truncated cuboctahedra');
  const colours = await legend(page);
  expect(colours).toHaveLength(4);
  const clip = await clear(page);
  const centre = { x: clip.width / 2 + 8, y: (clip.height + 90) / 2 };
  for (const moves of [0, 3]) {
    for (let k = 0; k < moves; k++) {
      // Through the crystal: many times into another chamber.
      await page.keyboard.down('Shift');
      await page.mouse.move(clip.x + centre.x - 150, clip.y + centre.y - 60);
      await page.mouse.down();
      await page.mouse.move(clip.x + centre.x + 130, clip.y + centre.y + 80, { steps: 6 });
      await page.mouse.up();
      await page.keyboard.up('Shift');
    }
    await aside(page);
    const shot = await atRest(page);
    const points = Array.from({ length: 45 }, (_, k) => {
      const [r, angle] = [32 * Math.sqrt(k + 1), k * 2.39996];
      return {
        x: Math.round(centre.x + r * Math.cos(angle)),
        y: Math.round(centre.y + r * Math.sin(angle)),
      };
    });
    const shown = await page.evaluate(
      async ({ png, at }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [image.width, image.height];
        const g = c.getContext('2d')!;
        g.drawImage(image, 0, 0);
        return at.map(({ x, y }) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]);
      },
      { png: shot.toString('base64'), at: points },
    );
    let checked = 0;
    const met = new Set<string>();
    for (const [k, p] of points.entries()) {
      const rgb = shown[k];
      if (Math.max(...rgb) < 55) continue; // on a seam, or in deep shade
      await page.mouse.move(clip.x + p.x, clip.y + p.y);
      await frames(page); // or the cell named may still be the one before
      await expect(tooltip(page)).toBeVisible();
      const noun = NOUNS[await tooltip(page).locator('b').innerText()];
      const own = colours.find((c) => c.text === noun)!.colour.map((c) => (c / 255) ** 1.4);
      const cosine =
        rgb.reduce((s, c, i) => s + c * own[i], 0) / (Math.hypot(...rgb) * Math.hypot(...own));
      // Beside a seam the colour is a mixture.
      if (cosine < 0.95) continue;
      met.add(noun);
      checked++;
    }
    expect(checked).toBeGreaterThan(28);
    expect(met.size).toBeGreaterThan(moves ? 1 : 2);
  }
  await expect(tooltip(page)).toContainText(/in the chamber of w = \S+, of length \d+/);
  none(errors);
});

test('cut, radius, colours and mirrors change the picture and the address', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#G2+1/geode');
  await expect(status(page)).toContainText('A ball of radius 3.29 has room for about 26,000');
  let before = await atRest(page);
  const step = async (act: () => Promise<unknown>, url: RegExp) => {
    await act();
    await expect(page).toHaveURL(url);
    await aside(page);
    await changed(page, before);
    before = await atRest(page);
  };
  await step(() => button(page, 'Cut', 'Half').click(), /cut=half/);
  await step(() => slider(page, 'Depth of the cut').fill('30'), /through=30/);
  await step(() => button(page, 'Cut', 'Whole').click(), /cut=whole/);
  await expect(slider(page, 'Depth of the cut')).toHaveCount(0);
  await step(() => slider(page, 'Radius').fill('40'), /radius=40/);
  await expect(status(page)).toContainText('A ball of radius 1.88 has room for about');
  await step(() => button(page, 'Colour', 'Chambers').click(), /colour=chambers/);
  await expect(status(page)).toContainText('W·{α₁}');
  await step(() => toggle(page, 'Mirrors').click(), /mirrors=false/);
  await step(() => button(page, 'Colour', 'Depth').click(), /colour=depth/);
  await expect(status(page)).toContainText('depth 0');
  // The address alone brings everything back.
  await page.reload();
  await expect(status(page)).toContainText('depth 0');
  await expect(slider(page, 'Radius')).toHaveValue('40');
  await expect(button(page, 'Cut', 'Whole')).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle(page, 'Mirrors').locator('input')).not.toBeChecked();
  none(errors);
});

test('turns, moves through the crystal, zooms and comes back', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A3+0/geode');
  await expect(status(page)).toContainText('truncated octahedra');
  const home = await atRest(page);
  const box = (await canvas(page).boundingBox())!;
  const [x, y] = [box.x + box.width * 0.35, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 40, { steps: 5 });
  await page.mouse.up();
  await aside(page);
  await changed(page, home);
  const turned = await atRest(page);
  await page.keyboard.down('Shift');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 120, y + 30, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await aside(page);
  await changed(page, turned);
  const moved = await atRest(page);
  await page.mouse.move(x + 60, y - 40);
  await page.mouse.wheel(0, -300);
  await aside(page);
  await changed(page, moved);
  await page.mouse.dblclick(x, y);
  await aside(page);
  await restsAs(page, home);
  none(errors);
});

test('breathes and drifts by itself, and stops where it is', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#E8/geode');
  await expect(status(page)).toContainText('the ball holds 57% of it');
  const still = await atRest(page);
  await toggle(page, 'Breathe').click();
  await expect(status(page)).not.toContainText('holds 57%');
  await moves(page, still);
  await toggle(page, 'Breathe').click();
  await expect(page).toHaveURL(/radius=\d+/);
  const held = Number(/radius=(\d+)/.exec(page.url())![1]);
  await expect(slider(page, 'Radius')).toHaveValue(String(held));
  // The slider takes over from the breath.
  await toggle(page, 'Breathe').click();
  await slider(page, 'Radius').fill('70');
  await expect(toggle(page, 'Breathe').locator('input')).not.toBeChecked();
  await expect(page).toHaveURL(/geode$/);
  await aside(page);
  await restsAs(page, still);
  await toggle(page, 'Drift').click();
  await aside(page);
  await page.waitForTimeout(3000);
  await toggle(page, 'Drift').click();
  const drifted = await atRest(page);
  expect(drifted.equals(still)).toBe(false);
  none(errors);
});

test('every kind of group in the list, and a word on every control', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+1/geode');
  const items = page.getByRole('listbox', { name: 'Reflection subgroups' }).getByRole('option');
  await expect(items.first()).toBeVisible();
  const kinds = await items.evaluateAll((els) =>
    els.map((el) => el.querySelector('[class*=meta]')!.textContent!),
  );
  for (const kind of new Set(kinds)) {
    const k = kinds.indexOf(kind);
    await items.nth(k).click();
    await expect(items.nth(k)).toHaveAttribute('aria-selected', 'true');
    await expect(status(page)).toContainText('acting on hyperbolic 3-space');
  }
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main input, main summary')]
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);
  none(errors);
});

test('on a phone the ball fits the screen and turns under a finger', async ({ browser }) => {
  test.slow();
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const page = await context.newPage();
  const errors = watchErrors(page);
  await page.goto('/#E8/geode');
  await expect(status(page)).toContainText('192 chambers');
  await expect(canvas(page)).toHaveAttribute('data-still', '');
  const over = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(over).toBeLessThanOrEqual(0);
  const shot = () => page.screenshot({ clip: { x: 0, y: 250, width: 390, height: 350 } });
  const before = await shot();
  await page.mouse.move(195, 420);
  await page.mouse.down();
  await page.mouse.move(260, 440, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await shot()).equals(before)).toBe(false);
  none(errors);
  await context.close();
});
