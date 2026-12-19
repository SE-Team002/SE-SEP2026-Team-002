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

let seededForUser: string | null = null;

/**
 * Called by the layouts after each unread-messages poll. The first poll for a
 * user only records what is already unread (no burst of old toasts); later
 * polls toast each newly arrived message once. No toast while the user is
 * already on a Messages page.
 */
export function notifyUnreadThreads(
  threads: { peerName: string; latestMessage: Message }[],
  currentUserId?: string,
) {
  if (!currentUserId) return;
  const firstPoll = seededForUser !== currentUserId;
  seededForUser = currentUserId;
  const onMessagesPage =
    typeof window !== 'undefined' && window.location.pathname.endsWith('/messages');

  for (const thread of threads) {
    const message = thread.latestMessage;
    if (!message?.id || notifiedIds.has(message.id)) continue;
    if (message.sender_id === currentUserId || message.read_at) continue;
    notifiedIds.add(message.id);
    if (!firstPoll && !onMessagesPage) {
      notifyNewMessage(thread.peerName, message.body || message.attachment_name || 'Sent an attachment');
    }
  }
}

/** Test helper: forget what was already shown. */
export function resetMessageToasts() {
  notifiedIds.clear();
  seededForUser = null;
}
