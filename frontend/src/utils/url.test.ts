import { describe, expect, it } from 'vitest';
import { toSafeExternalUrl } from './url';

describe('toSafeExternalUrl', () => {
  it('accepts valid http and https URLs', () => {
    expect(toSafeExternalUrl('https://github.com/mentor')).toBe('https://github.com/mentor');
    expect(toSafeExternalUrl('http://example.com/path?a=1')).toBe('http://example.com/path?a=1');
  });

  it('prepends https:// when no scheme is provided', () => {
    expect(toSafeExternalUrl('linkedin.com/in/mentor')).toBe('https://linkedin.com/in/mentor');
    expect(toSafeExternalUrl('  example.org/docs  ')).toBe('https://example.org/docs');
  });

  it('rejects unsafe schemes and empty inputs', () => {
    expect(toSafeExternalUrl('')).toBeNull();
    expect(toSafeExternalUrl('   ')).toBeNull();
    expect(toSafeExternalUrl(null)).toBeNull();
    expect(toSafeExternalUrl(undefined)).toBeNull();
    expect(toSafeExternalUrl('javascript:alert(1)')).toBeNull();
    expect(toSafeExternalUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(toSafeExternalUrl('file:///etc/passwd')).toBeNull();
  });
});
