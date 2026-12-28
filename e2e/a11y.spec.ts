import { expect, test } from '@playwright/test';
import { boot, driveAllStates, expectBaselineNotStale, NARROW, watchPageErrors } from './gate';

for (const width of ['desktop', 'phone'] as const) {
  test(`no WCAG A/AA violations at ${width} width`, async ({ page }) => {
    test.setTimeout(600_000);
    const errors = watchPageErrors(page);
    if (width === 'phone') await page.setViewportSize(NARROW);
    await boot(page);
    await driveAllStates(page, width);
    expect(errors, errors.join('\n')).toEqual([]);
    expectBaselineNotStale();
  });
}
