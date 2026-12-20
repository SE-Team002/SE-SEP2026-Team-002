import { describe, expect, it } from 'vitest';
import {
  ALL_CURATED_DOMAINS,
  MENTOR_DOMAIN_GROUPS,
  QUICK_DOMAIN_SUGGESTIONS,
} from './mentorDomains';

describe('mentorDomains', () => {
  it('defines non-empty domain groups with unique curated entries', () => {
    expect(MENTOR_DOMAIN_GROUPS.length).toBeGreaterThan(0);
    for (const group of MENTOR_DOMAIN_GROUPS) {
      expect(group.label.trim().length).toBeGreaterThan(0);
      expect(group.options.length).toBeGreaterThan(0);
    }
    expect(new Set(ALL_CURATED_DOMAINS).size).toBe(ALL_CURATED_DOMAINS.length);
  });

  it('ensures every quick suggestion belongs to the curated domain list', () => {
    expect(QUICK_DOMAIN_SUGGESTIONS.length).toBeGreaterThan(0);
    for (const suggestion of QUICK_DOMAIN_SUGGESTIONS) {
      expect(ALL_CURATED_DOMAINS).toContain(suggestion);
    }
  });
});
