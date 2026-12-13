import { describe, expect, it } from 'vitest';
import type { Message } from '@/types';
import { latestSentAt, mergeMessages } from './messages';

function msg(id: string, sentAt: string): Message {
  return { id, relationship_id: 'r1', sender_id: 's1', body: id, sent_at: sentAt };
}

describe('mergeMessages', () => {
  it('appends new messages in time order and drops duplicates', () => {
    const current = [msg('a', '2026-01-01T10:00:00Z'), msg('c', '2026-01-01T10:02:00Z')];
    const merged = mergeMessages(current, [msg('b', '2026-01-01T10:01:00Z'), msg('c', '2026-01-01T10:02:00Z')]);
    expect(merged.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('returns the same array when nothing is new', () => {
    const current = [msg('a', '2026-01-01T10:00:00Z')];
    expect(mergeMessages(current, [msg('a', '2026-01-01T10:00:00Z')])).toBe(current);
    expect(mergeMessages(current, [])).toBe(current);
  });
});

describe('latestSentAt', () => {
  it('finds the newest timestamp', () => {
    expect(latestSentAt([msg('a', '2026-01-01T10:05:00Z'), msg('b', '2026-01-01T10:01:00Z')])).toBe(
      '2026-01-01T10:05:00Z',
    );
    expect(latestSentAt([])).toBeNull();
  });
});
