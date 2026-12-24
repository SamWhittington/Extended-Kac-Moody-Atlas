/** The Stained glass view, driven as a user would, against known counts of states. */
import { expect, test, type Page } from '@playwright/test';

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

const status = (page: Page) => page.locator('main [class*=status]');
const canvas = (page: Page) => page.locator('main canvas');
const states = (page: Page) =>
  page.getByRole('group', { name: 'The automaton' }).getByRole('button');
const button = (page: Page, name: string) =>
  page.locator('main [data-open]').getByRole('button', { name, exact: true });
const LOAD = { timeout: 20_000 };

/** The part of the picture clear of the panel and the status line. */
async function area(page: Page) {
  const box = (await canvas(page).boundingBox())!;
  return { x: box.x, y: box.y, width: box.width - 330, height: box.height - 90 };
}

async function settled(page: Page): Promise<Buffer> {
  const clip = await area(page);
  let shot = await page.screenshot({ clip });
  await expect
    .poll(async () => shot.equals((shot = await page.screenshot({ clip }))), LOAD)
    .toBe(true);
  return shot;
}

/** The colours (0 to 255) of a picture at points of it, read by the page itself. */
const coloursAt = (page: Page, shot: Buffer, points: { x: number; y: number }[]) =>
  page.evaluate(
    async ({ png, points: at }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${png}`;
      await image.decode();
      const c = document.createElement('canvas');
      [c.width, c.height] = [image.width, image.height];
      const g = c.getContext('2d')!;
      g.drawImage(image, 0, 0);
      return at.map(({ x, y }) => [...g.getImageData(x, y, 1, 1).data.slice(0, 3)]);
    },
    { png: shot.toString('base64'), points },
  );

/** The pane under the pointer as the status tells it: its text and the colour beside it. */
const told = (page: Page) =>
  status(page)
    .locator('[class*=pane]')
    .evaluate((el) => {
      const swatch = el.querySelector('i');
      return {
        text: el.textContent ?? '',
        colour: swatch ? getComputedStyle(swatch).backgroundColor.match(/\d+/g)!.map(Number) : null,
      };
    });

test('counts the states: Shi’s (h + 1)², the order of a finite group, and AE3', async ({
  page,
}) => {
  test.slow();
  const errors = watchErrors(page);
  for (const [name, text, count] of [
    ['A2+0', 'W(3, 3, 3): 16 states, 6 small roots · (h + 1)² for h = 3', 16],
    ['C2+0', 'W(2, 4, 4): 25 states, 8 small roots · (h + 1)² for h = 4', 25],
    ['G2+0', 'W(2, 3, 6): 49 states, 12 small roots · (h + 1)² for h = 6', 49],
    ['A3', 'W(2, 3, 3): 24 states, 6 small roots · one for each element', 24],
    ['B3', 'W(2, 3, 4): 48 states, 9 small roots · one for each element', 48],
    ['A1+1', 'W(2, 3, ∞): 8 states, 4 small roots', 8],
    ['E8+1', 'W(2, 3, ∞): 8 states, 4 small roots', 8],
  ] as const) {
    await page.goto(`/#${name}/glass`);
    await expect(status(page)).toContainText(text, LOAD);
    await expect(states(page)).toHaveCount(count);
  }
  await page.goto('/#G2+0/glass?colour=cone');
  await expect(status(page)).toContainText('41 cone types', LOAD);
  await expect(states(page)).toHaveCount(41);
  await page.goto('/#A2/glass');
  await expect(page.getByText(/there is no triangle group/)).toBeVisible(LOAD);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

for (const colour of ['state', 'region']) {
  test(`the glass has the colour of the ${colour} named at each point, near and far`, async ({
    page,
  }) => {
    test.slow();
    const errors = watchErrors(page);
    await page.goto(`/#G2+1/glass?colour=${colour}`);
    await expect(status(page)).toContainText(/31 (states|regions)/, LOAD);
    const clip = await area(page);
    const centre = { x: clip.width / 2 - 8, y: (clip.height + 90) / 2 };
    for (const steps of [0, 5, 25]) {
      for (let k = 0; k < steps; k++) {
        await page.mouse.move(clip.x + centre.x + 150, clip.y + centre.y - 40);
        await page.mouse.down();
        await page.mouse.move(clip.x + centre.x - 150, clip.y + centre.y + 30, { steps: 3 });
        await page.waitForTimeout(100); // no inertia
        await page.mouse.up();
      }
      await page.mouse.move(clip.x + 4, clip.y + 4);
      const shot = await settled(page);
      const points = [-2, -1, 0, 1, 2].flatMap((i) =>
        [-2, -1, 0, 1, 2].map((j) => ({
          x: Math.round(centre.x + 88 * i + 11 * j),
          y: Math.round(centre.y + 88 * j - 7 * i),
        })),
      );
      const shown = await coloursAt(page, shot, points);
      let checked = 0;
      let longest = 0;
      for (const [k, p] of points.entries()) {
        const [r, g, b] = shown[k];
        if (Math.max(r, g, b) < 60) continue; // on a lead
        await page.mouse.move(clip.x + p.x, clip.y + p.y);
        await expect.poll(async () => (await told(page)).colour).not.toBeNull();
        const { text, colour: c } = await told(page);
        longest = Math.max(longest, Number(/length (\d+)/.exec(text)![1]));
        // The same hue: the light changes only how bright it is.
        const cosine =
          (r * c![0] + g * c![1] + b * c![2]) / (Math.hypot(r, g, b) * Math.hypot(...c!));
        expect(cosine, `${text} at ${p.x}, ${p.y}: ${shown[k]} for ${c}`).toBeGreaterThan(0.975);
        checked++;
      }
      expect(checked).toBeGreaterThan(12);
      if (steps) expect(longest).toBeGreaterThan(12);
    }
    expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
  });
}

test('a pane or a state lights up all panes like it', async ({ page }) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#C2+2/glass');
  await expect(status(page)).toContainText('W(3, 4, 4): 20 states, 8 small roots', LOAD);
  await expect(status(page)).toContainText('Point at a pane to read its word');
  const plain = await settled(page);
  const clip = await area(page);
  const at = { x: clip.x + clip.width * 0.5 + 60, y: clip.y + clip.height * 0.3 };
  await page.mouse.move(at.x, at.y);
  await expect(status(page)).toContainText(/w = \S+ · length [1-9]\d* · state \d+/);
  const state = Number(/state (\d+)/.exec((await told(page)).text)![1]);
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(new RegExp(`lit=${state}$`));
  await expect(states(page).nth(state - 1)).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(clip.x + 4, clip.y + 4);
  await expect(status(page)).toContainText(`Lit: state ${state}`);
  expect((await settled(page)).equals(plain)).toBe(false);
  // The same pane again puts the light out.
  await page.mouse.click(at.x, at.y);
  await expect(page).toHaveURL(/glass$/);
  await page.mouse.move(clip.x + 4, clip.y + 4);
  await expect.poll(async () => (await settled(page)).equals(plain), LOAD).toBe(true);
  // A state of the graph does the same, by mouse and by keyboard.
  await states(page).nth(3).click();
  await expect(page).toHaveURL(/lit=4/);
  await states(page).nth(6).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/lit=7/);
  // Another colouring or another algebra begins without a light.
  await button(page, 'Regions').click();
  await expect(page).toHaveURL(/glass\?colour=region$/);
  await expect(status(page)).toContainText('20 regions');
  await button(page, 'Cone types').click();
  await states(page).nth(2).click();
  await expect(page).toHaveURL(/colour=cone&lit=3/);
  await page.locator('aside').getByRole('button', { name: 'G', exact: true }).click();
  await expect(page).not.toHaveURL(/lit/);
  await page.getByText('Automaton', { exact: true }).click();
  await expect(states(page)).toHaveCount(0);
  await expect(page).toHaveURL(/graph=false/);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('drags, resets, changes group, explains itself, and works on a phone', async ({
  page,
  browser,
}) => {
  test.slow();
  const errors = watchErrors(page);
  await page.goto('/#A1+1/glass');
  await expect(status(page)).toContainText('8 states', LOAD);
  const before = await settled(page);
  const clip = await area(page);
  const at = { x: clip.x + clip.width / 2, y: clip.y + clip.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await page.mouse.move(at.x + 120, at.y + 50, { steps: 5 });
  await page.mouse.up();
  await page.mouse.move(clip.x + 4, clip.y + 4);
  expect((await settled(page)).equals(before)).toBe(false);
  await page.mouse.dblclick(at.x, at.y);
  await page.mouse.move(clip.x + 4, clip.y + 4);
  await expect.poll(async () => (await settled(page)).equals(before), LOAD).toBe(true);
  await page
    .getByRole('option', { name: /infinite area/ })
    .first()
    .click();
  await expect(status(page)).toContainText('‖');
  const bare = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main summary, main input, main [role=button]')]
      .filter((el) => el.getClientRects().length && !el.closest('[title]'))
      .map((el) => el.textContent || el.getAttribute('aria-label')),
  );
  expect(bare).toEqual([]);

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const more = watchErrors(phone);
  await phone.goto('/#G2+1/glass');
  await expect(status(phone)).toContainText('31 states', LOAD);
  await phone.touchscreen.tap(195, 420);
  await expect(phone).toHaveURL(/lit=\d+/);
  await phone.close();
  expect([...errors, ...more]).toHaveLength(0);
});
