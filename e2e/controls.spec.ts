/**
 * Every control of the application, driven as a user would, with the mathematics shown on screen
 * checked where it can be: counts, exponents and invariants against their known values.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { atRest, frames, restsAs, tooltip, watchErrors } from './picture';

const sidebar = (page: Page) => page.locator('aside');
const panel = (page: Page) => page.locator('main [data-open]');
const status = (page: Page) =>
  page
    .locator('main')
    .getByText(/roots ·|acting on|mirrors/)
    .first();
/** The first subgroup of each kind (geometry · volume) in the list, with its symbol. */
async function oneOfEachKind(items: Locator): Promise<{ index: number; symbol: string }[]> {
  const rows = await items.evaluateAll((els) =>
    els.map((el) => ({
      symbol: el.querySelector('[class*=name]')!.firstChild!.textContent!,
      kind: el.querySelector('[class*=meta]')!.textContent!,
    })),
  );
  const seen = new Set<string>();
  return rows.flatMap(({ symbol, kind }, index) =>
    seen.has(kind) ? [] : (seen.add(kind), [{ index, symbol }]),
  );
}

const fact = (page: Page, name: string) =>
  sidebar(page).locator('dl > div', { hasText: name }).locator('dd');

test('the algebra picker reaches every family, rank, kind and extension', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1');
  const heading = page.getByRole('heading', { level: 1 });
  for (const [family, name] of [
    ['B', 'B₂'],
    ['C', 'C₂'],
    ['D', 'D₄'],
    ['E', 'E₆'],
    ['F', 'F₄'],
    ['G', 'G₂'],
    ['A', 'A₂'],
  ]) {
    await sidebar(page).getByRole('button', { name: family, exact: true }).click();
    await expect(heading).toHaveText(name);
  }
  await sidebar(page).getByRole('button', { name: 'increase rank' }).click();
  await expect(heading).toHaveText('A₃');
  await sidebar(page).getByRole('button', { name: 'decrease rank' }).click();
  await sidebar(page).getByRole('button', { name: 'Affine' }).click();
  await expect(heading).toHaveText('A₂⁽¹⁾');
  await sidebar(page).getByRole('button', { name: 'Extended' }).click();
  await expect(heading).toHaveText('A₂⁺¹');
  await sidebar(page).getByRole('button', { name: 'increase extension' }).click();
  await expect(heading).toHaveText('A₂⁺²');
  // The Dynkin diagram has one node per simple root, and the Gram matrix is Lorentzian.
  await expect(sidebar(page).locator('svg[role=img] circle[r="7"]')).toHaveCount(5);
  await expect(fact(page, 'Signature')).toHaveText('(4, 1)');
  for (const [preset, name] of [
    ['E₁₀', 'E₈⁺¹'],
    ['AE₃', 'A₁⁺¹'],
    ['Gosset', 'E₈'],
  ]) {
    await sidebar(page)
      .getByRole('button', { name: new RegExp(preset) })
      .click();
    await expect(heading).toHaveText(name);
  }
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the invariants agree with the literature', async ({ page }) => {
  await page.goto('/#E8');
  await expect(fact(page, 'Positive roots')).toHaveText('120');
  await expect(fact(page, 'Dimension')).toHaveText('248');
  await expect(fact(page, 'Coxeter number')).toHaveText('30');
  await expect(sidebar(page).getByText('Φ₃₀')).toBeVisible();
  await page.goto('/#E8+1');
  await expect(fact(page, 'Spectral radius ρ(w)')).toHaveText('1.176280818'); // Lehmer's number
  await expect(fact(page, 'det B')).toHaveText('−1');
  await page.goto('/#G2+1');
  await expect(fact(page, 'Spectral radius ρ(w)')).toHaveText('1.722083806'); // paper, Table 5
  await page.goto('/#A1+1');
  await expect(fact(page, 'Spectral radius ρ(w)')).toHaveText('2.618033989'); // φ²
  await expect(fact(page, 'Signature')).toHaveText('(2, 1)');
  // The root lattice (Sect. 3): E8^{+3} = Q(E8) ⊕ Π¹·¹ ⊕ A2, det A = −3, discriminant Z/3.
  await page.goto('/#E8+3');
  await expect(fact(page, 'Root lattice')).toHaveText('Q(E₈) ⊕ Π¹·¹ ⊕ A₂');
  await expect(fact(page, 'det A')).toHaveText('−3 = −3 · det A(E₈)');
  await expect(fact(page, 'L*/L')).toHaveText('ℤ/3');
  await page.goto('/#E8+1');
  await expect(fact(page, 'L*/L')).toHaveText('trivial (unimodular)');
});

test('the root system view: every layout, plane, edge mode and toggle', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#E8/roots');
  const controls = panel(page);
  await expect(page.getByText('240 roots · 6,720 edges')).toBeVisible();
  // The rotation planes of the Coxeter element of E8 carry the exponents 1, 7, 11, 13.
  const slider = controls.getByRole('slider', { name: 'Rotation plane' });
  for (const [plane, exponent] of [
    [1, 7],
    [2, 11],
    [3, 13],
    [0, 1],
  ]) {
    await slider.fill(String(plane));
    await expect(controls.getByText(`exponent ${exponent}`)).toBeVisible();
  }
  await controls.getByRole('button', { name: 'Coxeter', exact: true }).click();
  await expect(page.getByText('240 roots · 240 edges')).toBeVisible(); // β — wβ: w permutes Φ
  await controls.getByRole('button', { name: 'None' }).click();
  await expect(page.getByText('240 roots · 0 edges')).toBeVisible();
  await controls.getByRole('button', { name: 'Depth' }).click();
  await expect(page.getByText('depth 0')).toBeVisible();
  await controls.getByText('Negative roots').click();
  await expect(page.getByText(/^120 roots/)).toBeVisible();
  for (const layout of ['3D', 'Graph', 'Graph 3D', 'Coxeter plane']) {
    await controls.getByRole('button', { name: layout, exact: true }).click();
    await expect(status(page)).toBeVisible();
  }
  // E10 within reflection depth 35: 705 positive roots (also found by the Python code).
  await page.goto('/#E8+1/roots?depth=35&signed=false&prune=false');
  await expect(page.getByText(/^705 roots/)).toBeVisible();
  await page.goto('/#E8+1/roots?layout=force2d&depth=10');
  await controls.getByText('Fill cells').click();
  await controls.getByText('Prune loose ends').click();
  await expect(status(page)).toBeVisible();
  await page.goto('/#E6+0/roots?layout=affine3d');
  await controls.getByText('Rotate', { exact: true }).click();
  await expect(status(page)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('nearest edges beyond finite type: chosen, kept in the URL, and not carried over', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/#E8/roots');
  const controls = panel(page);
  const nearest = controls.getByRole('button', { name: 'Nearest', exact: true });
  await expect(page.getByText('240 roots · 6,720 edges')).toBeVisible();
  // The polytope is the default of the finite type only: E10 opens on its orbit circles.
  await sidebar(page).getByRole('button', { name: 'Extended', exact: true }).click();
  await expect(page.getByText(/^304 roots · \d+ orbit circles/)).toBeVisible();
  await expect(page).toHaveURL(/#E8\+1\/roots$/);
  await nearest.click();
  // The nearest edges of an extended algebra join orbits under w: at depth 0 those of its simple
  // roots, 20 roots of each of the 20 orbits of E10.
  const orbits = controls.getByRole('checkbox', { name: 'Coxeter orbits' });
  const depth = controls.getByRole('slider', { name: 'Reflection depth' });
  await expect(page.getByText('400 roots · 18,382 edges')).toBeVisible();
  await expect(
    page.getByText(/orbits under .* of the simple roots, 20 roots of each/),
  ).toBeVisible();
  await expect(orbits).toBeChecked();
  await expect(depth).toHaveValue('0');
  await expect(controls.getByText('Prune loose ends')).toHaveCount(0);
  await expect(page).toHaveURL(/#E8\+1\/roots\?edges=nearest$/);
  await page.reload();
  await expect(page.getByText('400 roots · 18,382 edges')).toBeVisible();
  await expect(nearest).toHaveAttribute('aria-pressed', 'true');
  // A depth of reflections adds the orbits of the roots within it: one more at depth 4.
  await depth.fill('4');
  await expect(page.getByText('440 roots · 22,118 edges')).toBeVisible();
  await expect(
    page.getByText(/of the roots within reflection depth 4, 20 roots of each/),
  ).toBeVisible();
  await expect(page).toHaveURL(/#E8\+1\/roots\?edges=nearest&orbitDepth=4$/);
  await page.reload();
  await expect(page.getByText('440 roots · 22,118 edges')).toBeVisible();
  await depth.fill('0');
  await expect(page.getByText('400 roots · 18,382 edges')).toBeVisible();
  // Declined, the roots within the reflection depth come back, with a depth of their own.
  await controls.getByText('Coxeter orbits').click();
  await expect(page.getByText('304 roots · 10,536 edges')).toBeVisible();
  await expect(page).toHaveURL(/#E8\+1\/roots\?edges=nearest&orbits=false$/);
  await expect(depth).toHaveValue('14');
  await expect(controls.getByText('Prune loose ends')).toBeVisible();
  await page.reload();
  await expect(page.getByText('304 roots · 10,536 edges')).toBeVisible();
  await expect(orbits).not.toBeChecked();
  // The choice is for these edges alone.
  await controls.getByRole('button', { name: 'Coxeter', exact: true }).click();
  await expect(orbits).toHaveCount(0);
  await expect(depth).toBeVisible();
  await nearest.click();
  await expect(orbits).not.toBeChecked();
  // AE3 has no rotation plane: the graph stands in, and the choice still holds.
  await page.goto('/#A1+1/roots');
  await expect(page.getByText(/^724 roots · 985 edges/)).toBeVisible();
  await nearest.click();
  await expect(page.getByText(/^724 roots · 588 edges/)).toBeVisible();
  // Many roots: the depth is held back, as for every layout with a budget.
  await page.goto('/#A4+2/roots?depth=60&edges=nearest&orbits=false');
  await expect(controls.getByText(/\(limit\)/)).toBeVisible();
  // The orbits too: the deeper ones of A1++++ outgrow exact arithmetic.
  await page.goto('/#A1+3/roots?edges=nearest&orbitDepth=12');
  await expect(controls.getByText(/^\d+ \(limit\)$/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the disk view: every subgroup, picture and option', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#G2+1/disk');
  const controls = panel(page);
  const items = controls.getByRole('option');
  await expect(items.first()).toBeVisible();
  const kinds = await oneOfEachKind(items);
  // Compact, cusped and of infinite area; Euclidean; spherical.
  expect(kinds.length).toBe(5);
  for (const { index, symbol } of kinds) {
    await items.nth(index).click();
    await expect(page.getByText(`W${symbol} acting on the`)).toBeVisible();
  }
  await items.first().click();
  for (const picture of ['Tiling', 'Root graph', 'Mirrors']) {
    await controls.getByRole('button', { name: picture, exact: true }).click();
  }
  await controls.getByRole('button', { name: 'Root graph', exact: true }).click();
  for (const name of ['α₂', 'α₋₁', 'β₃']) {
    await controls.getByRole('button', { name, exact: true }).click();
    await expect(page.getByText(/roots within distance/)).toBeVisible();
  }
  await controls.getByText(/^Every mirror of W/).click();
  await expect(page.getByText(/further mirrors of W/)).toBeVisible();
  await controls.getByRole('slider', { name: 'Reflection depth' }).fill('16');
  await expect(page.getByText(/within depth 16/).first()).toBeVisible();
  // Navigation: drag, rotate, zoom, reset.
  const canvas = page.locator('main canvas');
  const box = (await canvas.boundingBox())!;
  const c = { x: box.x + box.width * 0.35, y: box.y + box.height / 2 };
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + 80, c.y + 30, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.down('Shift');
  await page.mouse.move(c.x + 50, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x, c.y + 50, { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await page.mouse.wheel(0, -400);
  await page.mouse.dblclick(c.x, c.y);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the ball view: every tetrahedral group, depth and rotation', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+2/ball');
  const controls = panel(page);
  // Without rotation the page draws only on change, so software GL keeps up.
  await controls.getByText('Rotate', { exact: true }).click();
  const items = controls.getByRole('option');
  await expect(items.first()).toBeVisible();
  for (const { index, symbol } of await oneOfEachKind(items)) {
    await items.nth(index).click();
    await expect(page.getByText(`W${symbol} on hyperbolic 3-space`)).toBeVisible();
  }
  const mirrors = async () =>
    Number(
      (await page.getByText(/[\d,]+ mirrors/).innerText())
        .match(/([\d,]+) mirrors/)![1]
        .replace(/,/g, ''),
    );
  await items.first().click();
  await controls.getByRole('slider', { name: 'Reflection depth' }).fill('6');
  await expect(controls.getByText('6', { exact: true })).toBeVisible();
  // The reply waits behind the frame being drawn, which takes seconds in software GL under load.
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  const few = await mirrors();
  await controls.getByRole('slider', { name: 'Reflection depth' }).fill('16');
  await expect.poll(mirrors).toBeGreaterThan(few);
  const box = (await page.locator('main canvas').boundingBox())!;
  await page.mouse.move(box.x + 300, box.y + 300);
  await page.mouse.wheel(0, -300);
  await page.mouse.dblclick(box.x + 300, box.y + 300);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('slices with mirrors that never meet: listed after the others, drawn in every picture', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await page.goto('/#E8+1/disk');
  const controls = panel(page);
  const items = controls.getByRole('option');
  await expect(items.first()).toBeVisible();
  const symbols = await items.evaluateAll((els) =>
    els.map((el) => el.querySelector('[class*=name]')!.firstChild!.textContent!),
  );
  // The five hyperbolic triangles of the modular slice, then those with mirrors apart (Sect. 8).
  for (const t of ['(2, 3, ∞)', '(2, ∞, ∞)', '(3, 3, ∞)', '(3, ∞, ∞)', '(∞, ∞, ∞)'])
    expect(symbols.slice(0, 5)).toContain(t);
  const far = symbols.findIndex((t) => t.includes('‖'));
  expect(far).toBeGreaterThan(4);
  expect(symbols.slice(far).every((t) => t.includes('‖'))).toBe(true);
  await items.nth(far).click();
  await expect(controls.getByText('hyperbolic · infinite area').first()).toBeVisible();
  await expect(page.getByText(`W${symbols[far]} acting on the hyperbolic plane`)).toBeVisible();
  for (const picture of ['Tiling', 'Root graph', 'Mirrors']) {
    await controls.getByRole('button', { name: picture, exact: true }).click();
  }
  await controls.getByText(/^Every mirror of W/).click();
  await expect(page.getByText(/further mirrors of W/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('spatial pictures turn by themselves, but not with reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 600 });
  const views = ['/#G2+1/ball?depth=2', '/#A3/roots?layout=coxeter3d'];
  for (const view of views) {
    await page.goto(view);
    await expect(status(page)).toBeVisible();
    for (let k = 0; k < 3; k++) await frames(page);
    await expect(page.locator('main canvas')).not.toHaveAttribute('data-still');
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const view of views) {
    await page.goto(view);
    await restsAs(page, await atRest(page));
  }
});

test('the Coxeter axis in the disk and the ball (Sect. 6.5)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/disk');
  const controls = panel(page);
  await controls.getByText('Coxeter axis', { exact: true }).click();
  // A1+1: λ = φ², so w = s₁s₋₁s₀ (bipartite) moves its axis by log φ² = 0.9624.
  await expect(page.getByText('w = s₁s₋₁s₀ glides along its axis by log λ = 0.9624')).toBeVisible();
  await expect(page.getByText(/The mirrors of wᵏα₁, k = −6…6, cross it log λ apart/)).toBeVisible();
  for (const name of ['α₀', 'α₋₁', 'α₁'])
    await controls.getByRole('button', { name, exact: true }).click();
  // Fig. 2a with the Coxeter orbit of α1 circled.
  await controls.getByRole('button', { name: 'Root graph', exact: true }).click();
  await controls.getByRole('slider', { name: 'Reflection depth' }).fill('22');
  await expect(page.getByText('Circled: wᵏα₁ for k = 0, 1, 2, 3, 4, 5, 6')).toBeVisible();
  // A Euclidean group has no axis.
  await page.goto('/#G2+0/disk');
  await expect(controls.getByRole('checkbox', { name: 'Coxeter axis' })).toBeDisabled();
  // The ball: G2+1, λ = 1.722083806 (Table 5), log λ = 0.5435, and a turn about the axis.
  await page.goto('/#G2+1/ball');
  await controls.getByText('Rotate', { exact: true }).click();
  await controls.getByText('Coxeter axis', { exact: true }).click();
  await expect(
    page.getByText(/moves along its axis by log λ = 0\.5435, turning \d+\.\d° about it/),
  ).toBeVisible();
  for (const name of ['α₂', 'α₀', 'α₋₁'])
    await controls.getByRole('button', { name, exact: true }).click();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the cosmological billiard of AE3 (Sect. 10)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A1+1/disk');
  const controls = panel(page);
  await controls.getByText('Billiard').click();
  await expect(page.getByText(/^40 bounces: /)).toBeVisible();
  await expect(
    page.getByText(/^u = \d+\.\d{4} = \[\d+; .*\]: the lengths of the eras$/),
  ).toBeVisible();
  await controls.getByRole('slider', { name: 'Direction' }).fill('200');
  await controls.getByRole('slider', { name: 'Bounces' }).fill('120');
  await expect(page.getByText(/^120 bounces: /)).toBeVisible();
  // Along the axis of w: periodic, with u = φ = [1; 1, 1, 1, 1, …], an epoch in each era.
  await controls.getByRole('button', { name: 'Coxeter axis', exact: true }).click();
  await expect(
    page.getByText('u = 1.6180 = [1; 1, 1, 1, 1, …]: the lengths of the eras'),
  ).toBeVisible();
  await expect(page.getByText(/bounces: s₁s₋₁s₀ · s₁s₋₁s₀ · s₁s₋₁s₀ ·/)).toBeVisible();
  // In the root graph, the walk of the roots w_k⁻¹ β.
  await controls.getByRole('button', { name: 'Centre', exact: true }).click();
  await controls.getByRole('button', { name: 'Root graph', exact: true }).click();
  await expect(page.getByText(/The roots wₖ⁻¹β walk \d+ roots of the graph/)).toBeVisible();
  // A Euclidean chamber has no billiard here.
  await page.goto('/#G2+0/disk');
  await expect(controls.getByRole('checkbox', { name: 'Billiard' })).toBeDisabled();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the twisted towers of Sect. 9: picked, named and described', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#A4+1');
  const heading = page.getByRole('heading', { level: 1 });
  const picker = sidebar(page);
  await picker.getByRole('button', { name: 'Twisted A⁽²⁾' }).click();
  await expect(heading).toHaveText('A₄⁽²⁾⁺¹');
  await expect(page).toHaveURL(/#A4\(2\)\+1\//);
  await expect(picker.getByRole('button', { name: 'Finite' })).toBeDisabled();
  // A_{2ℓ}^{(2)}, ℓ = 2: three root lengths, det A_n = −2n, the head B2.
  await expect(fact(page, 'Weyl orbits')).toHaveText('3 · long, intermediate, short');
  await expect(fact(page, 'det A')).toHaveText('−2 = −1 · det A(B₂)');
  await expect(fact(page, 'Root lattice')).toHaveText('Q(B₂) ⊕ Π¹·¹');
  await picker.getByRole('button', { name: 'increase extension' }).click();
  await expect(fact(page, 'det A')).toHaveText('−4 = −2 · det A(B₂)');
  // Its spectra are those of C2: λ1 is the λ of C2+1 (Table 5), the limit 1 + √2.
  await page.goto('/#A4(2)+1/spectrum');
  await expect(page.getByText(/^λ = 2\.0810189966 for A₄⁽²⁾⁺¹/)).toBeVisible();
  await expect(panel(page).getByText('λₙ ↗ λ∞ = 2.4142135624')).toBeVisible();
  // D4(3): only rank 4; back to untwisted D keeps the rank.
  await picker.getByRole('button', { name: 'D', exact: true }).click();
  await picker.getByRole('button', { name: 'Twisted D⁽³⁾' }).click();
  await expect(heading).toHaveText('D₄⁽³⁾⁺¹');
  await picker.getByRole('button', { name: 'Untwisted' }).click();
  await expect(heading).toHaveText('D₄⁺¹');
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the Billiard view: the table, its controls and what Sect. 10 says', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#E8+1/roots');
  await page.getByRole('button', { name: 'Billiard' }).click();
  await expect(page).toHaveURL(/#E8\+1\/billiard/);
  const controls = panel(page);
  await expect(page.getByText(/^40 bounces: /)).toBeVisible();
  await expect(controls.getByText('E₁₀: eleven-dimensional supergravity')).toBeVisible();
  await expect(controls.getByText('1 class of walls')).toBeVisible();
  // log λ1 of E10 = log 1.17628 (Lehmer), rising to the log of the plastic number.
  await expect(
    controls.getByText('A periodic trajectory of length log λ = 0.162358'),
  ).toBeVisible();
  await expect(
    controls.getByText(/log λ∞ = 0\.281200, the logarithm of the plastic number/),
  ).toBeVisible();
  await expect(
    controls.getByText(
      /the walls of α₁ … α₈, α₀ meet at the ideal vertex \[δ\], whose stabiliser is W\(E₈⁽¹⁾\)$/,
    ),
  ).toBeVisible();
  await controls.getByRole('slider', { name: 'Bounces' }).fill('90');
  await expect(page.getByText(/^90 bounces: /)).toBeVisible();
  // The settings are its own: the disk view has no billiard running.
  await page.getByRole('button', { name: 'Poincaré disk' }).click();
  await expect(page.getByText(/bounces: /)).toHaveCount(0);
  // AE3: two classes of walls of the same length; A2+2: the cusp fixed by W(Â2) × W(A1).
  await page.goto('/#A1+1/billiard');
  await expect(controls.getByText('AE₃: pure gravity in 4 dimensions')).toBeVisible();
  await expect(controls.getByText(/two have roots of the same length/)).toBeVisible();
  await page.goto('/#A2+2/billiard');
  await expect(controls.getByText(/α₁, α₂, α₀, α₋₂ meet .* W\(A₂⁽¹⁾\) × W\(A₁\)$/)).toBeVisible();
  await expect(controls.getByText('A loop round the tube')).toBeVisible();
  // No billiard for a finite algebra.
  await page.goto('/#E8/billiard');
  await expect(page.getByText(/choose an extended algebra/)).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('the Spectrum view states what the paper does', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/#E8+1/roots');
  await page.getByRole('button', { name: 'Spectrum' }).click();
  await expect(page).toHaveURL(/#E8\+1\/spectrum/);
  const controls = panel(page);
  // Tables 5 and 3: Lehmer's number, rising to the plastic number.
  await expect(
    page.getByText('λ = 1.1762808183 for E₈⁺¹, a Salem number of degree 10'),
  ).toBeVisible();
  await expect(
    controls.getByText("Lehmer's number, the smallest Salem number of degree 10"),
  ).toBeVisible();
  await expect(controls.getByText('λₙ ↗ λ∞ = 1.3247179572')).toBeVisible();
  await expect(controls.getByText('x³ − x − 1')).toBeVisible();
  await expect(
    controls.getByText('χₙ = (t + 1)χₙ₋₁ − tχₙ₋₂ holds exactly for n = 2 … 10'),
  ).toBeVisible();
  await controls.getByRole('slider', { name: 'Tower up to n' }).fill('18');
  await expect(
    controls.getByText('χₙ = (t + 1)χₙ₋₁ − tχₙ₋₂ holds exactly for n = 2 … 18'),
  ).toBeVisible();
  // Eq. (diagonal): A4^{+4} in the cyclic class has λ = φ².
  await page.goto('/#A4+4/spectrum');
  await expect(
    page.getByText('λ = 2.6180339887 for A₄⁺⁴, a quadratic Pisot number of degree 2'),
  ).toBeVisible();
  await expect(controls.getByText(/^χ\(Aᵣ⁺ʳ\) = \(t² − 3t \+ 1\)σᵣσᵣ₋₁ for every r/)).toBeVisible();
  // Two classes for A3: bipartite (= B2 = C2) and cyclic (Tables 1 and 5).
  await page.goto('/#A3+1/spectrum');
  await expect(page.getByText(/^λ = 2\.08101\d+ for A₃⁺¹/)).toBeVisible();
  await controls.getByRole('button', { name: 'Cyclic', exact: true }).click();
  await expect(page.getByText(/^λ = 2\.29663\d+ for A₃⁺¹/)).toBeVisible();
  // Folding: G2, B3 and D4 are fused, and so are the duals A5(2) of B3 and D4(3) of G2 (Sect. 9).
  await page.goto('/#G2+1/spectrum');
  const j = '\u2060';
  await expect(
    controls.getByText(`the same λₙ for every n: A${j}₅${j}⁽²⁾, B${j}₃, D${j}₄, D${j}₄${j}⁽³⁾`),
  ).toBeVisible();
  // A2 has only the cyclic class: a statement, not a button that does nothing.
  await page.goto('/#A2+1/spectrum');
  await expect(controls.getByText(/^Cyclic, in the order α₁ … αr, α₀, α₋₁ …/)).toBeVisible();
  await expect(controls.getByRole('button', { name: 'Cyclic' })).toHaveCount(0);
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('blocks, sheets and trees (Props. 4.2–4.4, Fig. 3)', async ({ page }) => {
  const errors = watchErrors(page);
  const controls = panel(page);
  // (b) The free sheet of G2+1: the paper's β, level 6, the tiling 4.6.12.
  await page.goto('/#G2+1/disk?mode=graph');
  await controls
    .getByRole('option')
    .filter({ hasText: 'Euclidean' })
    .filter({ hasText: 'parabolic' })
    .click();
  await controls.getByRole('button', { name: 'Free sheet' }).click();
  await expect(
    page.getByText('Free orbit of β = 12α₁ + 9α₂ + 7α₀ + 6α₋₁, level 6: the tiling 4.6.12'),
  ).toBeVisible();
  // (c) The tube of A2+1 and its winding cycle.
  await page.goto('/#A2+1/disk?mode=graph');
  await controls
    .getByRole('option')
    .filter({ hasText: 'Euclidean' })
    .filter({ hasText: 'parabolic' })
    .click();
  await expect(page.getByText('Vermilion: the winding cycle, once round the tube')).toBeVisible();
  await page.goto('/#A3+1/roots?layout=force2d&depth=8&signed=false&edges=reflections');
  await expect(
    page.getByText('Vermilion: the winding cycle, which no polygons fill'),
  ).toBeVisible();
  // (a) The tree of blocks of A1+2: off until asked for, dismissed by its own button.
  await page.goto('/#A1+2/roots?layout=force2d&depth=11&signed=false&edges=reflections');
  const caption = page.getByText(/^Tree of blocks: /);
  await expect(controls.getByRole('checkbox', { name: 'Tree of blocks' })).not.toBeChecked();
  await expect(caption).toHaveCount(0);
  await controls.getByText('Tree of blocks').click();
  await expect(
    page.getByText(/^Tree of blocks: \d+ orbits of W\(A₁ × A₂\) and W\(A₃\), a tree$/),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Hide the tree of blocks' }).click();
  await expect(caption).toHaveCount(0);
  await expect(controls.getByRole('checkbox', { name: 'Tree of blocks' })).not.toBeChecked();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('Weyl orbits: Table 2, and the parity that splits the long roots (Sect. 4.1)', async ({
  page,
}) => {
  const errors = watchErrors(page);
  for (const [name, orbits] of [
    ['C3+1', '3 · long ×2, short'],
    ['C3+4', '3 · long ×2, short'],
    ['A1+1', '2 · long ×2'],
    ['B3+1', '2 · long, short'],
    ['G2+2', '2 · long, short'],
    ['E8+1', '1'],
  ] as const) {
    await page.goto(`/#${name}`);
    await expect(fact(page, 'Weyl orbits')).toHaveText(orbits);
  }
  await page.goto('/#C3+1');
  await expect(fact(page, 'Long orbits')).toHaveText('split by α₃ᵛ parity');
  await page.goto('/#E8+1');
  await expect(fact(page, 'Long orbits')).toHaveCount(0);
  // Hovering a long root names its orbit by the parity.
  await page.goto('/#A1+1/roots?layout=force2d&depth=8&signed=false&edges=reflections');
  await expect(page.getByText(/^\d+ roots · \d+ edges/)).toBeVisible();
  await atRest(page);
  const box = (await page.locator('main canvas').boundingBox())!;
  let text = '';
  for (let x = box.x + 120; x < box.x + box.width - 360 && !text; x += 9) {
    for (let y = box.y + 120; y < box.y + box.height - 120 && !text; y += 9) {
      await page.mouse.move(x, y);
      text = await tooltip(page);
    }
  }
  expect(text).toMatch(
    /α₁ᵛ-coefficient of βᵛ (odd: the orbit of α₁|even: the other orbit of long roots)/,
  );
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('on a phone the sidebar is a drawer and the panel folds', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = watchErrors(page);
  await page.goto('/#G2+1/disk');
  const drawer = page.locator('aside');
  await expect(drawer).not.toBeInViewport();
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(drawer).toBeInViewport();
  await drawer.getByRole('button', { name: 'Close menu' }).click();
  await expect(drawer).not.toBeInViewport();
  const head = page.getByRole('button', { name: 'Triangle groups' });
  await head.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  expect(errors, errors.slice(0, 5).join('\n')).toHaveLength(0);
});

test('history: the back button restores the previous algebra and view', async ({ page }) => {
  // A light second view: in software WebGL a heavy one can hold the page for seconds.
  await page.goto('/#E8/roots');
  await page.goto('/#G2+1/spectrum');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('G₂⁺¹');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('E₈');
  await expect(page).toHaveURL(/#E8\/roots$/);
  await expect(page.getByText('240 roots')).toBeVisible();
});
