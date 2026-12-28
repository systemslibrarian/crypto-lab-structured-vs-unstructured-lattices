import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { auditContrast, formatContrastFailures } from './contrast';
import { auditControlNames, formatControlNameFailures } from './control-names';
import { assertThisLab } from './identity';
import { auditNonText } from './nontext';
import { NONTEXT_BASELINE } from './nontext-baseline';

/**
 * The accessibility gate for this lab: WCAG 2.1 A/AA on the production build,
 * in every state a reader can reach, at desktop and phone width.
 *
 * - Nothing is injected into the page and nothing hidden is forced open. Every
 *   state is reached through the control a reader would use.
 * - Reduced motion is set with emulateMedia before navigation and asserted
 *   from inside the page. The lab then starts paused, and the 120° turn jumps
 *   straight to its result.
 * - axe's violations are not the whole oracle. The incomplete list is asserted
 *   too, and contrast, control boundaries, reflow, scroll regions and focus
 *   targets are measured separately.
 */
export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

/** A phone-width viewport, for the reflow half of the gate (WCAG 1.4.10). */
export const NARROW = { width: 380, height: 800 };

/**
 * Wait until no finite animation has been running for six frames, so a colour
 * sampled halfway through a transition is never reported as a finding.
 */
export async function settle(page: Page, budgetMs = 4000): Promise<void> {
  await page.waitForFunction(
    (budget: number) => {
      const w = window as unknown as { __quietFrames?: number; __settleStart?: number };
      if (w.__settleStart === undefined) w.__settleStart = performance.now();
      const done = (): boolean => {
        w.__quietFrames = 0;
        w.__settleStart = undefined;
        return true;
      };
      const running = document.getAnimations().filter((a) => {
        if (a.playState !== 'running') return false;
        const timing = a.effect?.getComputedTiming?.();
        // An infinite decorative animation never drains; waiting on it hangs.
        return timing?.iterations !== Infinity;
      });
      w.__quietFrames = running.length === 0 ? (w.__quietFrames ?? 0) + 1 : 0;
      if (w.__quietFrames >= 6) return done();
      if (performance.now() - (w.__settleStart ?? 0) > budget) return done();
      return false;
    },
    budgetMs,
    { timeout: 20_000, polling: 'raf' }
  );
}

/** No visible text may render at opacity 0 once reduced motion has applied. */
async function expectNotBlank(page: Page, label: string): Promise<void> {
  const invisible = await page.evaluate(() => {
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll('body *'))) {
      const own = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      if (!own) continue;
      // Deliberately hidden subtrees are not "blank", they are closed.
      if (!(el as HTMLElement).checkVisibility?.({ checkVisibilityCSS: true })) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      let effective = 1;
      let node: Element | null = el;
      while (node) {
        effective *= parseFloat(getComputedStyle(node).opacity);
        node = node.parentElement;
      }
      if (effective === 0) {
        out.push(`${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim()}`);
      }
    }
    return Array.from(new Set(out));
  });
  expect(invisible, `no visible text may render at opacity 0 in state: ${label}`).toEqual([]);
}

/** Page and console errors. Attach before boot, assert after the drive. */
export function watchPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  return errors;
}

/** Exactly one banner landmark: the hero is a header with role="group". */
export async function assertSingleBanner(page: Page): Promise<void> {
  const banners = await page.evaluate(() => {
    const scoped = new Set(['MAIN', 'ARTICLE', 'ASIDE', 'NAV', 'SECTION']);
    const isBanner = (el: Element): boolean => {
      if (el.getAttribute('role') === 'banner') return true;
      if (el.tagName !== 'HEADER') return false;
      if (el.getAttribute('role')) return false; // explicit non-banner role wins
      for (let p = el.parentElement; p; p = p.parentElement) if (scoped.has(p.tagName)) return false;
      return true;
    };
    return [...document.querySelectorAll('header,[role="banner"]')].filter(isBanner).length;
  });
  expect(banners, 'exactly one banner landmark').toBe(1);
}

/** An explicit role on a list must be "list", and the list must not be empty. */
export async function assertListSemantics(page: Page): Promise<void> {
  const broken = await page.$$eval('ul[role], ol[role]', (els) =>
    els
      .filter((e) => e.getAttribute('role') !== 'list' || e.children.length === 0)
      .map(
        (e) =>
          `${e.tagName.toLowerCase()}[role=${e.getAttribute('role')}] with ${e.children.length} children`
      )
  );
  expect(
    broken,
    'an explicit non-list role on a list deletes its semantics; an empty role="list" fails aria-required-children'
  ).toEqual([]);
}

/**
 * Shared setup. It asserts structure and never product copy: what a string
 * says belongs in claims.spec.ts, where a failure names the copy.
 */
export async function boot(page: Page): Promise<void> {
  page.setDefaultTimeout(20_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await assertThisLab(page, '.');
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await assertSingleBanner(page);
  await assertListSemantics(page);
  await expect(page.locator('main#app')).toHaveCount(1);
  await expect(page.locator('a.cl-skip-link')).toHaveAttribute('href', '#app');
  await expect(page.locator('.exhibit-strip-item')).toHaveCount(4);
  await expect(page.locator('.exhibit-strip-item[aria-current="true"]')).toHaveCount(1);
  await expect(page.locator('#theme-toggle, #themeToggle, .theme-toggle, .theme-toggle-btn, [data-theme-toggle]')).toHaveCount(0);
  await page.waitForFunction(() => (window as unknown as { __SCENE_READY__?: boolean }).__SCENE_READY__ === true);
  await expect(page.locator('.webgl-failed')).toHaveCount(0);
  await expect(page.locator('#canvas-structured')).toBeVisible();
  await expect(page.locator('#canvas-unstructured')).toBeVisible();
  await expect(page.locator('#arithmetic-panel')).toBeHidden();
  await expect(page.locator('#drawer-backdrop')).toBeHidden();
  await expect(page.locator('#lesson-body')).not.toBeEmpty();
  await settle(page);
  await expectNotBlank(page, 'first paint');
}

/** Reflow (WCAG 1.4.10): the page itself never scrolls sideways. */
export async function expectNoHorizontalOverflow(page: Page, label: string): Promise<void> {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    if (doc.scrollWidth <= doc.clientWidth) return null;

    // Only elements that actually push the DOCUMENT sideways are culprits. A
    // wide box inside an `overflow: auto` wrapper has a huge bounding rect but
    // is clipped by its scroller and contributes nothing to the document's
    // scroll width — naming it sends you off fixing the wrong element.
    const clipped = (el: Element): boolean => {
      // An absolutely positioned box is clipped by its CONTAINING BLOCK, not by
      // the nearest scroller, so skip ancestors that do not establish one.
      const pos = getComputedStyle(el).position;
      if (pos === 'fixed') return false;
      let needPositioned = pos === 'absolute';
      let n = el.parentElement;
      while (n && n !== doc) {
        const style = getComputedStyle(n);
        if (needPositioned) {
          if (
            style.position === 'static' &&
            style.transform === 'none' &&
            style.filter === 'none' &&
            style.perspective === 'none' &&
            !style.contain.includes('paint') &&
            !style.contain.includes('layout')
          ) {
            n = n.parentElement;
            continue;
          }
          needPositioned = false;
        }
        const ox = style.overflowX;
        if (ox === 'auto' || ox === 'scroll' || ox === 'hidden' || ox === 'clip') return true;
        n = n.parentElement;
      }
      return false;
    };

    const over = Array.from(document.querySelectorAll('body *'))
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter((x) => x.r.width > 0 && x.r.right > doc.clientWidth + 1)
      .sort((a, b) => b.r.right - a.r.right);
    const widest = over.filter((x) => !clipped(x.el))[0] ?? over[0];
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      widest: widest
        ? `${clipped(widest.el) ? '[clipped] ' : ''}${widest.el.tagName.toLowerCase()}${widest.el.id ? '#' + widest.el.id : ''}` +
          `${widest.el.getAttribute('class') ? '.' + widest.el.getAttribute('class')!.trim().split(/\s+/).join('.') : ''}` +
          ` @${Math.round(widest.r.width)}px right=${Math.round(widest.r.right)}`
        : '(none identified)',
    };
  });
  expect.soft(overflow, `page must not scroll horizontally in state: ${label}`).toBeNull();
}

/** Every scrolling region needs a keyboard route (WCAG 2.1.1). */
export async function expectScrollersReachable(page: Page, label: string): Promise<void> {
  const unreachable = await page.evaluate(() => {
    const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    return Array.from(document.querySelectorAll<HTMLElement>('body *'))
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1)
      .filter((el) => {
        const cs = getComputedStyle(el);
        return ['auto', 'scroll'].includes(cs.overflowX) || ['auto', 'scroll'].includes(cs.overflowY);
      })
      .filter((el) => el.tabIndex < 0 && !el.querySelector(FOCUSABLE))
      .map(
        (el) =>
          `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim()}` +
          ` (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`
      );
  });
  expect.soft(
    Array.from(new Set(unreachable)),
    `scrolling regions with no keyboard route in state: ${label}`
  ).toEqual([]);
}

/** Nothing may take focus while it paints nothing (WCAG 2.4.3, 2.4.7). */
export async function expectNoInvisibleFocusTargets(page: Page, label: string): Promise<void> {
  const bad = await page.evaluate(() => {
    const FOCUSABLE = 'a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])';
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(FOCUSABLE))) {
      if (el.tabIndex < 0) continue;
      // display:none / visibility:hidden already remove it from the tab order.
      if (!el.checkVisibility?.({ checkVisibilityCSS: true })) continue;
      let effective = 1;
      for (let n: Element | null = el; n; n = n.parentElement) {
        effective *= parseFloat(getComputedStyle(n).opacity);
      }
      const r = el.getBoundingClientRect();
      if (effective !== 0 && r.width > 0 && r.height > 0) continue;
      // Confirm it really is reachable rather than inferring it.
      const before = document.activeElement;
      el.focus();
      const took = document.activeElement === el;
      (before as HTMLElement | null)?.focus?.();
      if (took) {
        out.push(
          `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${(el.getAttribute('class') ?? '').trim()}` +
            ` (opacity ${effective}, ${Math.round(r.width)}x${Math.round(r.height)})`
        );
      }
    }
    return Array.from(new Set(out));
  });
  expect.soft(bad, `focusable elements that paint nothing in state: ${label}`).toEqual([]);
}

/** Ratcheted non-text contrast (WCAG 1.4.11); see nontext-baseline.ts. */
const nonTextSeen = new Set<string>();

export async function expectNoNewNonTextFailures(page: Page, label: string): Promise<void> {
  const found = await auditNonText(page);
  // Capture mode: emit every finding and assert nothing, so a baseline can be
  // generated by the SAME path that checks it.
  if (process.env.NT_BASELINE_CAPTURE) {
    for (const f of found) {
      console.log(`NTCAP|${f.kind}|${f.selector}|${f.ratio}|${f.required}|${/POSITIONED/.test(f.detail)}`);
    }
    return;
  }
  const problems: string[] = [];
  for (const f of found) {
    const key = `${f.kind}|${f.selector}`;
    nonTextSeen.add(key);
    const base = NONTEXT_BASELINE[key];
    if (!base) {
      problems.push(`NEW ${f.ratio}:1 (needs ${f.required}:1) [${f.kind}] ${f.selector} — ${f.detail}`);
    } else if (f.ratio < base.ratio - 0.01) {
      problems.push(`WORSE ${f.selector}: ${f.ratio}:1, baseline recorded ${base.ratio}:1`);
    }
  }
  expect.soft(problems, `new or worsened non-text contrast in state: ${label}`).toEqual([]);
}

/** Fail if a baselined finding never appeared in the drive. */
export function expectBaselineNotStale(): void {
  const unseen = Object.keys(NONTEXT_BASELINE).filter((k) => !nonTextSeen.has(k));
  expect(
    unseen,
    'baselined non-text findings that no longer appear — delete them from nontext-baseline.ts (or restore the drive state that showed them)'
  ).toEqual([]);
}

/** Every check, on the page as it stands. */
export async function scan(page: Page, label: string): Promise<void> {
  await settle(page);
  await expectNotBlank(page, label);
  // Two axe runs: withTags and withRules write the same option, so chaining
  // them would silently drop every WCAG rule.
  const wcag = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const landmarks = await new AxeBuilder({ page })
    .withRules(['landmark-no-duplicate-banner', 'landmark-unique', 'landmark-one-main', 'landmark-complementary-is-top-level'])
    .analyze();
  const brief = (list: typeof wcag.violations) =>
    list.map((v) => ({ id: v.id, help: v.help, nodes: v.nodes.map((n) => n.target.join(' ')).slice(0, 8) }));
  expect.soft(brief([...wcag.violations, ...landmarks.violations]), `axe violations in state: ${label}`).toEqual([]);
  // Only color-contrast may stay undecided, because the next check computes it.
  expect
    .soft(brief([...wcag.incomplete, ...landmarks.incomplete].filter((v) => v.id !== 'color-contrast')), `axe incomplete in state: ${label}`)
    .toEqual([]);
  expect
    .soft([...new Set(formatContrastFailures(await auditContrast(page)))], `text contrast in state: ${label}`)
    .toEqual([]);
  // axe skips aria-hidden text, but a sighted reader still sees it.
  expect
    .soft(
      [...new Set(formatContrastFailures(await auditContrast(page, '[aria-hidden="true"], [aria-hidden="true"] *', true)))],
      `aria-hidden text contrast in state: ${label}`,
    )
    .toEqual([]);
  expect
    .soft(formatControlNameFailures(await auditControlNames(page)), `controls without a real name in state: ${label}`)
    .toEqual([]);
  await expectNoNewNonTextFailures(page, label);
  await expectScrollersReachable(page, label);
  await expectNoInvisibleFocusTargets(page, label);
  await expectNoHorizontalOverflow(page, label);
}

/** Open an exhibit through its strip cell, and prove that it opened. */
export async function openStep(page: Page, step: number): Promise<void> {
  await page.locator(`.exhibit-strip-item[data-step="${step}"]`).click();
  await expect(page.locator(`.exhibit-strip-item[data-step="${step}"]`)).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#step-count')).toHaveText(String(step));
}

/** Drive the lab through the states that render content, scanning each. */
export async function driveAllStates(page: Page, width: string): Promise<void> {
  await scan(page, `${width}: arrival`);
  await page.locator('a.cl-skip-link').focus();
  await scan(page, `${width}: skip link focused`);
  await page.locator('#symmetry-button').click();
  await expect(page.locator('#symmetry-result')).toBeVisible();
  await scan(page, `${width}: turn complete`);
  await page.locator('#arithmetic-button').click();
  await expect(page.locator('#arithmetic-panel')).toBeVisible();
  await scan(page, `${width}: step 1 arithmetic`);
  await page.locator('#overview-button').click();
  await expect(page.locator('#toast')).toHaveClass(/is-visible/);
  await scan(page, `${width}: toast showing`);
  await openStep(page, 2);
  await page.locator('[data-scalar="1,2"]').click();
  await expect(page.locator('[data-scalar="1,2"]')).toHaveAttribute('aria-pressed', 'true');
  await scan(page, `${width}: step 2 entry selected`);
  await openStep(page, 3);
  await page.locator('[data-poly="1,0"]').click();
  await page.locator('.coefficient-picker [data-coefficient="2"]').click();
  await expect(page.locator('.scalar-cell.is-derived')).toHaveCount(4);
  await scan(page, `${width}: step 3 coefficient selected`);
  await openStep(page, 4);
  await expect(page.locator('.comparison-table')).toHaveCount(2);
  await scan(page, `${width}: step 4 comparison`);
  await page.locator('#sync-button').click();
  await page.locator('#basis-button').click();
  await page.locator('#play-button').hover();
  await scan(page, `${width}: toggles off, play hovered`);
  for (const step of [1, 2, 3, 4]) {
    await openStep(page, step);
    await page.locator('#more-detail-button').click();
    await expect(page.locator('#drawer-backdrop')).toBeVisible();
    await scan(page, `${width}: step ${step} more detail`);
    await page.locator('#close-drawer-button').click();
    await expect(page.locator('#drawer-backdrop')).toBeHidden();
  }
}
