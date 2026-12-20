import { describe, expect, it } from 'vitest';
import { currentCohort } from './cohort';

describe('currentCohort', () => {
  it('maps January–April dates to the Jan term', () => {
    expect(currentCohort(new Date(2026, 0, 15))).toBe('Jan-2026');
    expect(currentCohort(new Date(2026, 3, 30))).toBe('Jan-2026');
  });

  it('maps May–August dates to the May term', () => {
    expect(currentCohort(new Date(2026, 4, 1))).toBe('May-2026');
    expect(currentCohort(new Date(2026, 7, 31))).toBe('May-2026');
  });

  it('maps September–December dates to the Sept term', () => {
    expect(currentCohort(new Date(2026, 8, 1))).toBe('Sept-2026');
    expect(currentCohort(new Date(2026, 11, 20))).toBe('Sept-2026');
  });
});
