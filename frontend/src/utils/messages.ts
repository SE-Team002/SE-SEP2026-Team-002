import type { Message } from '@/types';

/** Merge incoming messages into a list, dropping duplicates and keeping time order. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((m) => [m.id, m]));
  let changed = false;
  for (const message of incoming) {
    if (!byId.has(message.id)) {
      byId.set(message.id, message);
      changed = true;
    }
  }
  if (!changed) return current;
  return [...byId.values()].sort(
    (a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime(),
  );
}

/** Timestamp of the newest message, or null for an empty list. */
export function latestSentAt(messages: Message[]): string | null {
  let latest: string | null = null;
  let latestMs = -Infinity;
  for (const message of messages) {
    const ms = new Date(message.sent_at).getTime();
    if (ms > latestMs) {
      latestMs = ms;
      latest = message.sent_at;
    }
  }
  return latest;
}
