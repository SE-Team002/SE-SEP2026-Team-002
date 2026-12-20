import { describe, expect, it } from 'vitest';
import {
  buildAvailabilityPayload,
  normalizeDayLabel,
  normalizeSlotLabel,
  parseMentorAvailability,
} from './mentorAvailability';

describe('mentorAvailability utilities', () => {
  it('normalizes weekday aliases and slot labels', () => {
    expect(normalizeDayLabel('monday')).toBe('Mon');
    expect(normalizeDayLabel('Thurs')).toBe('Thu');
    expect(normalizeDayLabel('Weekends')).toBe('Weekends');
    expect(normalizeSlotLabel('wednesday 19:00')).toBe('Wed 19:00');
    expect(normalizeSlotLabel('Saturday 10:00 - 11:00')).toBe('Sat 10:00 - 11:00');
  });

  it('parses availability from structured object, explicit slots, and legacy day maps', () => {
    const fromStructured = parseMentorAvailability({
      days: ['Monday', 'Wednesday'],
      time_slots: ['19:00', '21:00'],
    });
    expect(fromStructured.days).toEqual(['Mon', 'Wed']);
    expect(fromStructured.timeSlots).toEqual(['19:00', '21:00']);
    expect(fromStructured.slots).toEqual(['Mon 19:00', 'Mon 21:00', 'Wed 19:00', 'Wed 21:00']);

    const fromExplicit = parseMentorAvailability(null, ['tuesday 17:00', 'tuesday 17:00', 'Fri 09:00']);
    expect(fromExplicit.slots).toEqual(['Tue 17:00', 'Fri 09:00']);
    expect(fromExplicit.days).toEqual(['Tue', 'Fri']);
    expect(fromExplicit.timeSlots).toEqual(['17:00', '09:00']);

    const fromLegacyMap = parseMentorAvailability({
      Monday: ['18:00'],
      Saturday: '10:00',
    });
    expect(fromLegacyMap.slots).toEqual(['Mon 18:00', 'Sat 10:00']);
  });

  it('builds deduplicated availability payloads from slots or day/time fallbacks', () => {
    const fromSlots = buildAvailabilityPayload([], [], ['Monday 19:00', 'Mon 19:00', 'Wed 21:00']);
    expect(fromSlots).toEqual({
      days: ['Mon', 'Wed'],
      time_slots: ['19:00', '21:00'],
      slots: ['Mon 19:00', 'Wed 21:00'],
    });

    const fromFallback = buildAvailabilityPayload(['friday', 'sunday'], ['14:00'], []);
    expect(fromFallback).toEqual({
      days: ['Fri', 'Sun'],
      time_slots: ['14:00'],
      slots: [],
    });
  });
});
