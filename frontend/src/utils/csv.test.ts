import { describe, expect, it } from 'vitest';
import { csvCell } from './csv';

describe('csvCell', () => {
  it('returns empty string for null and undefined', () => {
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  it('escapes spreadsheet formula injection prefixes', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(csvCell('-1+2')).toBe("'-1+2");
    expect(csvCell('@mention')).toBe("'@mention");
  });

  it('wraps values containing commas, quotes, or newlines and doubles inner quotes', () => {
    expect(csvCell('Hello, World')).toBe('"Hello, World"');
    expect(csvCell('Say "Hi"')).toBe('"Say ""Hi"""');
    expect(csvCell('Line1\nLine2')).toBe('"Line1\nLine2"');
  });

  it('passes plain text and numbers through unchanged', () => {
    expect(csvCell('Karan Malhotra')).toBe('Karan Malhotra');
    expect(csvCell(42)).toBe('42');
  });
});
