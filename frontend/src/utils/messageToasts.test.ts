import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Message } from '@/types';
import { notifyUnreadThreads, resetMessageToasts } from './messageToasts';

function msg(id: string, extra: Partial<Message> = {}): Message {
  return { id, relationship_id: 'r1', sender_id: 'mentor-1', body: `hi ${id}`, sent_at: '', read_at: null, ...extra } as Message;
}

describe('notifyUnreadThreads', () => {
  afterEach(() => {
    resetMessageToasts();
    window.history.pushState({}, '', '/');
  });

  it('skips messages already unread on the first poll, then toasts each new one once', () => {
    const shown: string[] = [];
    const listener = (e: Event) => shown.push((e as CustomEvent).detail.body);
    window.addEventListener('mentorlink:new-message', listener);

    notifyUnreadThreads([{ peerName: 'Aditi', latestMessage: msg('m1') }], 'student-1');
    expect(shown).toEqual([]);

    notifyUnreadThreads([{ peerName: 'Aditi', latestMessage: msg('m2') }], 'student-1');
    notifyUnreadThreads([{ peerName: 'Aditi', latestMessage: msg('m2') }], 'student-1');
    expect(shown).toEqual(['hi m2']);

    // Own messages and read messages never toast.
    notifyUnreadThreads([{ peerName: 'Aditi', latestMessage: msg('m3', { sender_id: 'student-1' }) }], 'student-1');
    notifyUnreadThreads([{ peerName: 'Aditi', latestMessage: msg('m4', { read_at: '2026-12-19' }) }], 'student-1');
    expect(shown).toEqual(['hi m2']);

    window.removeEventListener('mentorlink:new-message', listener);
  });

  it('does not toast while the user is on a Messages page', () => {
    const spy = vi.fn();
    window.addEventListener('mentorlink:new-message', spy);
    notifyUnreadThreads([], 'mentor-9');
    window.history.pushState({}, '', '/dashboard/mentor/messages');
    notifyUnreadThreads([{ peerName: 'Karan', latestMessage: msg('x1', { sender_id: 'student-2' }) }], 'mentor-9');
    expect(spy).not.toHaveBeenCalled();
    window.removeEventListener('mentorlink:new-message', spy);
  });
});
