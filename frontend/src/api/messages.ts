import { apiClient } from './client';
import type { Message } from '@/types';

export const messagesApi = {
  getMessages: (relationshipId: string) =>
    apiClient.get<Message[]>(`/relationships/${relationshipId}/messages`).then((r) => r.data),

  sendMessage: (relationshipId: string, content: string) =>
    apiClient.post<Message>(`/relationships/${relationshipId}/messages`, { content }).then((r) => r.data),

  markRead: (relationshipId: string) =>
    apiClient.post(`/relationships/${relationshipId}/messages/read`).then((r) => r.data),
};
