import { useEffect, useRef } from 'react';
import { messagesApi } from '@/api/messages';
import { getChatSocket } from '@/api/realtime';
import type { Message } from '@/types';
import { latestSentAt } from '@/utils/messages';

/** Safety-net poll for missed pushes (e.g. while the socket reconnects). */
export const FALLBACK_POLL_INTERVAL_MS = 30000;

/**
 * Live updates for an open conversation: messages are pushed over the chat
 * WebSocket, with a slow poll and a catch-up fetch on (re)connect so nothing
 * is missed. `onNewMessages` receives only messages the list does not have yet
 * (callers should still merge by id).
 */
export function useLiveMessages(
  relationshipId: string | null,
  messages: Message[],
  onNewMessages: (incoming: Message[]) => void,
  fallbackIntervalMs: number = FALLBACK_POLL_INTERVAL_MS,
) {
  const sinceRef = useRef<string | null>(null);
  const callbackRef = useRef(onNewMessages);

  sinceRef.current = latestSentAt(messages);
  callbackRef.current = onNewMessages;

  useEffect(() => {
    if (!relationshipId) return;
    let cancelled = false;
    let inFlight = false;

    function deliver(incoming: Message[]) {
      if (cancelled || incoming.length === 0 || !relationshipId) return;
      callbackRef.current(incoming);
      messagesApi.markRead(relationshipId).catch(() => undefined);
    }

    async function catchUp() {
      if (inFlight || document.visibilityState !== 'visible' || !relationshipId) return;
      inFlight = true;
      try {
        const since = sinceRef.current ?? new Date(0).toISOString();
        deliver(await messagesApi.getMessagesSince(relationshipId, since));
      } catch {
        // Transient failure: the next tick or push will catch up.
      } finally {
        inFlight = false;
      }
    }

    const socket = getChatSocket();
    const join = () => {
      socket?.emit('join', { relationship_id: relationshipId });
      catchUp();
    };
    const onPushed = (message: Message) => {
      if (message?.relationship_id === relationshipId) deliver([message]);
    };

    if (socket) {
      socket.on('connect', join);
      socket.on('message:new', onPushed);
      if (socket.connected) join();
    }

    const timer = window.setInterval(catchUp, fallbackIntervalMs);
    const onVisible = () => {
      if (document.visibilityState === 'visible') catchUp();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      if (socket) {
        socket.off('connect', join);
        socket.off('message:new', onPushed);
        if (socket.connected) socket.emit('leave', { relationship_id: relationshipId });
      }
    };
  }, [relationshipId, fallbackIntervalMs]);
}
