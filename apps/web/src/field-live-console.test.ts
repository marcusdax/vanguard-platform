import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { damageClassLabel, toPercent } from './components/FieldLiveConsole';

describe('FieldLiveConsole E5/E6 visual clarity', () => {
  it('normalizes confidence fractions and percentages to a clamped 0–100 scale', () => {
    expect(toPercent(0.86)).toBe(86);
    expect(toPercent(42)).toBe(42);
    expect(toPercent(1)).toBe(100);
    expect(toPercent(140)).toBe(100);
    expect(toPercent(-0.2)).toBe(0);
    expect(toPercent(null)).toBeNull();
    expect(toPercent(undefined)).toBeNull();
    expect(toPercent(Number.NaN)).toBeNull();
  });

  it('renders damage class codes as readable labels with a safe fallback', () => {
    expect(damageClassLabel('HAIL_IMPACT')).toBe('HAIL IMPACT');
    expect(damageClassLabel('NO_DEFECT_DETECTED')).toBe('NO DEFECT DETECTED');
    expect(damageClassLabel(undefined)).toBe('ASSESSED');
  });

  it('keeps accessibility + honesty guarantees in the component source', () => {
    const src = readFileSync(
      resolve(process.cwd(), 'src/components/FieldLiveConsole.tsx'),
      'utf8',
    );
    // Meters expose native semantics and a printed text value (never color/length alone).
    expect(src).toContain('role="meter"');
    expect(src).toContain('aria-valuetext');
    // Both original line-art illustrations carry accessible names.
    expect(src.match(/role="img"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(src).toContain('aria-label="Line illustration of an idle broadcast antenna"');
    expect(src).toContain('aria-label="Line illustration of an empty field ledger clipboard"');
    // The vision panel keeps the heuristic (non-verified) disclosure.
    expect(src).toContain('an estimate, not a verified\n                inspection');
    // The strike metric keeps its per-100-sq-ft unit label.
    expect(src).toContain('strikes / 100 sq ft');
    // Live sessions surface their genuine startedAt freshness cue.
    expect(src).toContain('sess.startedAt');
  });
});
