import { expect, test, type Page } from '@playwright/test';
import { boot, openStep } from './gate';

type Vec = [number, number, number];

const det = (a: Vec, b: Vec, c: Vec): number =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - b[0] * (a[1] * c[2] - a[2] * c[1]) + c[0] * (a[1] * b[2] - a[2] * b[1]);

/** Read a basis such as "(3,−1,−1), (0,3,−1), (2,0,2)" back off the page. */
async function basisOnPage(page: Page, name: 'Structured' | 'Unstructured'): Promise<[Vec, Vec, Vec]> {
  const row = page.locator('.basis-comparison > div').filter({ has: page.locator('strong', { hasText: new RegExp(`^${name}$`) }) });
  const text = (await row.locator('span').textContent()) ?? '';
  const vectors = [...text.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].replace(/−/g, '-').split(',').map(Number) as Vec);
  expect(vectors, `three basis vectors for ${name}`).toHaveLength(3);
  return vectors as [Vec, Vec, Vec];
}

/** Count how many of the 125 points stay in the lattice under (a,b,c) -> (c,-a,-b), by Cramer's rule. */
function countMatches([b1, b2, b3]: [Vec, Vec, Vec]): number {
  const d = det(b1, b2, b3);
  let matches = 0;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      for (let k = -2; k <= 2; k++) {
        const p = [0, 1, 2].map((t) => i * b1[t] + j * b2[t] + k * b3[t]);
        const turned: Vec = [p[2], -p[0], -p[1]];
        const parts = [det(turned, b2, b3), det(b1, turned, b3), det(b1, b2, turned)];
        if (parts.every((n) => n % d === 0)) matches++;
      }
    }
  }
  return matches;
}

test('the turn result equals a count made from the bases printed on the page', async ({ page }) => {
  await boot(page);
  await page.locator('#arithmetic-button').click();
  const structured = await basisOnPage(page, 'Structured');
  const unstructured = await basisOnPage(page, 'Unstructured');
  expect(Math.abs(det(...structured))).toBe(26);
  expect(Math.abs(det(...unstructured))).toBe(26);

  await expect(page.locator('#symmetry-result'), 'no result before the turn').toHaveCount(0);
  await expect(page.locator('[data-ghost-count="structured"]')).toHaveText('Prediction not yet revealed');
  await page.locator('#symmetry-button').click();
  await expect(page.locator('[data-ghost-count="structured"]')).toHaveText(`${countMatches(structured)} / 125 ghost matches`);
  await expect(page.locator('[data-ghost-count="unstructured"]')).toHaveText(`${countMatches(unstructured)} / 125 ghost matches`);
  await expect(page.locator('#symmetry-result')).toContainText(`Structured: ${countMatches(structured)}/125`);
  await expect(page.locator('#symmetry-result')).toContainText(`Unstructured: ${countMatches(unstructured)}/125`);
});

test('resetting the turn removes the old result everywhere', async ({ page }) => {
  await boot(page);
  await page.locator('#symmetry-button').click();
  await expect(page.locator('#symmetry-result')).toBeVisible();
  await page.locator('#symmetry-button').click();
  await expect(page.locator('#symmetry-result')).toHaveCount(0);
  await expect(page.locator('[data-symmetry-count]')).toHaveText(['Which lattice will land on itself?', 'Which lattice will land on itself?']);
  await expect(page.locator('#selection-status')).toHaveText('Ghost turn reset. Make a new prediction.');
});

test('the expanded matrix is the multiplication matrix of the polynomial shown', async ({ page }) => {
  await boot(page);
  await openStep(page, 3);
  for (const poly of ['0,0', '1,1']) {
    await page.locator(`[data-poly="${poly}"]`).click();
    const a = (await page.locator('.coefficient-picker button').allTextContents()).map((t) => Number(t.split('=')[1]));
    expect(a).toHaveLength(4);
    const cells = (await page.locator('.expansion-matrix .scalar-cell').allInnerTexts()).map((t) => parseInt(t, 10));
    expect(cells).toHaveLength(16);
    // Column c is x^c times a: shift each coefficient c places and negate what wraps, because x^4 = -1.
    const expected = Array.from({ length: 16 }, () => 0);
    for (let c = 0; c < 4; c++) {
      for (let i = 0; i < 4; i++) {
        const power = i + c;
        expected[(power % 4) * 4 + c] = power < 4 ? a[i] : (17 - a[i]) % 17;
      }
    }
    expect(cells).toEqual(expected);
  }
});

test('a new example changes the arithmetic and keeps it modulo 17', async ({ page }) => {
  await boot(page);
  await openStep(page, 2);
  const read = async () => (await page.locator('.scalar-matrix .scalar-cell').allInnerTexts()).map((t) => parseInt(t, 10));
  const before = await read();
  await page.locator('#new-example-button').click();
  const after = await read();
  expect(after).not.toEqual(before);
  for (const n of [...before, ...after]) {
    expect(n).toBeGreaterThanOrEqual(0);
    expect(n).toBeLessThan(17);
  }
});

test('the size table shows the published bytes, and structure is the smaller choice', async ({ page }) => {
  await boot(page);
  await openStep(page, 4);
  const row = async (name: string) =>
    (await page.locator('.size-table tbody tr', { hasText: name }).locator('td').allTextContents())
      .slice(0, 2)
      .map((t) => Number(t.replace(/[^0-9]/g, '')));
  const [mlkemKey, mlkemCt] = await row('ML-KEM-768');
  const [frodoKey, frodoCt] = await row('FrodoKEM-976');
  // FIPS 203 Table 3, and draft-longa-cfrg-frodokem-04 Table 6.
  expect([mlkemKey, mlkemCt, frodoKey, frodoCt]).toEqual([1184, 1088, 15632, 15792]);
  // The same key sizes from the parameters: k=3 polynomials of 256 twelve-bit coefficients plus a 32-byte seed,
  // and a 976 x 8 matrix of 16-bit entries plus a 16-byte seed.
  expect(mlkemKey).toBe((3 * 256 * 12) / 8 + 32);
  expect(frodoKey).toBe((976 * 8 * 16) / 8 + 16);
});

test('the page says what the symmetry does not show', async ({ page }) => {
  await boot(page);
  await expect(page.locator('.dimension-note')).toContainText('Real cryptographic constructions use much higher dimensions');
  await openStep(page, 2);
  await expect(page.locator('#lesson-body')).toContainText('not either drawn lattice basis');
  await openStep(page, 3);
  await expect(page.locator('.toy-warning')).toContainText('ML-KEM uses x²⁵⁶ + 1');
  await openStep(page, 4);
  await expect(page.locator('#lesson-body')).toContainText('This does not imply ML-KEM is broken');
});

test('the strip, the step buttons and the count agree at both ends', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#previous-button')).toBeDisabled();
  for (const step of [2, 3, 4]) {
    await page.locator('#next-button').click();
    await expect(page.locator('.exhibit-strip-item[aria-current="true"]')).toHaveAttribute('data-step', String(step));
    await expect(page.locator('#step-count')).toHaveText(String(step));
  }
  await expect(page.locator('#next-button')).toBeDisabled();
});

test('More detail keeps keyboard focus inside and gives it back', async ({ page }) => {
  await boot(page);
  await page.locator('#more-detail-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#close-drawer-button')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  expect(await page.evaluate(() => document.querySelector('#detail-drawer')!.contains(document.activeElement))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#drawer-backdrop')).toBeHidden();
  await expect(page.locator('#more-detail-button')).toBeFocused();
});

test('the page ends with Further reading, Related demos and the verse, in that order and outside main', async ({ page }) => {
  await boot(page);
  const order = await page.evaluate(() =>
    ['main', '#further-reading', '.related-demos', '.scripture-footer'].map((s) => {
      const el = document.querySelector(s)!;
      return { top: el.getBoundingClientRect().top, inMain: s !== 'main' && !!el.closest('main') };
    }),
  );
  expect(order.map((o) => o.top)).toEqual([...order.map((o) => o.top)].sort((a, b) => a - b));
  expect(order.some((o) => o.inMain)).toBe(false);
  await expect(page.locator('.scripture-footer')).toHaveCount(1);
  const dois = page.locator('#further-reading a[href^="https://doi.org/"]');
  await expect(dois).toHaveCount(5);
  for (const link of await dois.all()) {
    const text = (await link.textContent()) ?? '';
    await expect(link).toHaveAttribute('href', `https://doi.org/${text.replace(/^doi:/, '')}`);
  }
  await expect(page.locator('.related-demos a')).toHaveCount(5);
});

test('the Step 3 explanation still plays after the Step 1 turn', async ({ page }) => {
  await boot(page);
  await page.locator('#symmetry-button').click();
  await expect(page.locator('#symmetry-result')).toBeVisible();
  await openStep(page, 3);
  // Reduced motion starts the page paused, so start the explanation by hand.
  await page.locator('#play-button').click();
  await expect(page.locator('#play-button')).toHaveAttribute('aria-pressed', 'true');
  const token = page.locator('.shift-lane .flow-token').first();
  const start = await token.evaluate((element) => (element as HTMLElement).style.transform);
  await expect.poll(() => token.evaluate((element) => (element as HTMLElement).style.transform)).not.toBe(start);
});
