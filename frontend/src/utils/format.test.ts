import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatSuggestedDuration,
  getStatusBadgeClass,
} from './format';

describe('format utilities', () => {
  it('formats valid ISO dates and falls back on invalid strings', () => {
    expect(formatDate('2026-12-20T12:00:00Z')).toMatch(/Dec 20, 2026/);
    expect(formatDate('not-a-date')).toBe('not-a-date');
  });

  it('formats valid ISO datetimes and falls back on invalid strings', () => {
    expect(formatDateTime('2026-12-20T12:30:00Z')).toMatch(/2026/);
    expect(formatDateTime('invalid-dt')).toBe('invalid-dt');
  });

  it('formats suggested durations with rounding and fallback', () => {
    expect(formatSuggestedDuration(30)).toBe('~30m');
    expect(formatSuggestedDuration(44.6)).toBe('~45m');
    expect(formatSuggestedDuration(0)).toBe('~45m');
    expect(formatSuggestedDuration(null, 60)).toBe('~60m');
  });

  it('maps entity statuses to the 4-color badge palette', () => {
    expect(getStatusBadgeClass('active')).toBe('badge-emerald');
    expect(getStatusBadgeClass('completed')).toBe('badge-emerald');
    expect(getStatusBadgeClass('pending')).toBe('badge-yellow');
    expect(getStatusBadgeClass('in_progress')).toBe('badge-yellow');
    expect(getStatusBadgeClass('cancelled')).toBe('badge-black');
    expect(getStatusBadgeClass('unknown_status')).toBe('badge-black');
  });
});
