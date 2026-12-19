import type { Message } from '@/types';

export interface NewMessageToast {
  senderName: string;
  body: string;
}

/** Show an Instagram-style toast when a new message arrives from someone else. */
export function notifyNewMessage(senderName: string, body: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('mentorlink:new-message', {
        detail: { senderName, body } satisfies NewMessageToast,
      }),
    );
  }
}

const notifiedIds = new Set<string>();

/**
 * Notify only for messages that are new (not already seen) and unread
 * from another user. Once notified, a message id is never notified again.
 */
export function notifyNewMessageIfUnread(message: Message, currentUserId?: string) {
  if (!message.id) return;
  if (notifiedIds.has(message.id)) return;
  if (message.sender_id === currentUserId) return;
  if (message.read_at) return;
  notifiedIds.add(message.id);
  notifyNewMessage(message.sender?.display_name || 'Someone', message.body);
}
