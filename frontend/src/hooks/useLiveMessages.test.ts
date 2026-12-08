import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messagesApi } from '@/api/messages';
import type { Message } from '@/types';
import { useLiveMessages } from './useLiveMessages';

type Handler = (...args: unknown[]) => void;

const fakeSocket = {
  connected: true,
  handlers: new Map<string, Set<Handler>>(),
  emit: vi.fn(),
  on(event: string, handler: Handler) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler);
    return this;
  },
  off(event: string, handler: Handler) {
    this.handlers.get(event)?.delete(handler);
    return this;
  },
  fire(event: string, ...args: unknown[]) {
    this.handlers.get(event)?.forEach((handler) => handler(...args));
  },
};

vi.mock('@/api/realtime', () => ({ getChatSocket: () => fakeSocket }));

const existing: Message = {
  id: 'm1',
  relationship_id: 'rel-1',
  sender_id: 's1',
  body: 'hi',
  sent_at: '2026-01-01T10:00:00Z',
};
const pushed: Message = { ...existing, id: 'm2', body: 'pushed', sent_at: '2026-01-01T10:01:00Z' };

describe('useLiveMessages', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    fakeSocket.handlers.clear();
    fakeSocket.emit.mockClear();
    vi.spyOn(messagesApi, 'markRead').mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('joins the room, catches up, and delivers pushed messages for this chat only', async () => {
    const since = vi.spyOn(messagesApi, 'getMessagesSince').mockResolvedValue([]);
    const onNew = vi.fn();

    const { unmount } = renderHook(() => useLiveMessages('rel-1', [existing], onNew, 30000));

    expect(fakeSocket.emit).toHaveBeenCalledWith('join', { relationship_id: 'rel-1' });
    expect(since).toHaveBeenCalledWith('rel-1', existing.sent_at);

    act(() => {
      fakeSocket.fire('message:new', { ...pushed, relationship_id: 'other' });
      fakeSocket.fire('message:new', pushed);
    });
    expect(onNew).toHaveBeenCalledTimes(1);
    expect(onNew).toHaveBeenCalledWith([pushed]);

    unmount();
    expect(fakeSocket.emit).toHaveBeenCalledWith('leave', { relationship_id: 'rel-1' });
    expect(fakeSocket.handlers.get('message:new')?.size ?? 0).toBe(0);
  });

  it('falls back to polling on the interval', async () => {
    const since = vi.spyOn(messagesApi, 'getMessagesSince').mockResolvedValue([pushed]);
    const onNew = vi.fn();

    renderHook(() => useLiveMessages('rel-1', [existing], onNew, 1000));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });

    expect(since.mock.calls.length).toBeGreaterThanOrEqual(2); // join catch-up + interval
    expect(onNew).toHaveBeenCalledWith([pushed]);
  });

  it('does nothing without a conversation', () => {
    const since = vi.spyOn(messagesApi, 'getMessagesSince');
    renderHook(() => useLiveMessages(null, [], vi.fn(), 1000));
    expect(fakeSocket.emit).not.toHaveBeenCalled();
    expect(since).not.toHaveBeenCalled();
  });
});
