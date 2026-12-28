/**
 * Known WCAG 1.4.11 / generated-content findings in this lab.
 *
 * This file is a to-do list, not a set of exemptions. The gate ratchets on it:
 * a finding that is not listed fails, a listed finding that gets worse fails,
 * and a listed finding that no longer appears fails until its entry is deleted.
 *
 * It is empty because every finding of the first full drive was fixed in
 * src/style.css. `NT_BASELINE_CAPTURE=1 npm run test:a11y` prints findings
 * through the same path that checks them and asserts nothing.
 */
export const NONTEXT_BASELINE: Record<string, { ratio: number; required: number; unverified: boolean }> = {};
