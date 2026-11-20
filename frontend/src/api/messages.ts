import { apiClient } from './client';

export interface ChatMessage {
  id: string;
  relationship_id: string;
  sender_id: string;
  sender_role?: string;
  sender_name?: string;
  body: string;
  sent_at: string;
  read_at?: string;
}

export const messagesApi = {
  getMessages: async (relationshipId: string) => {
    const res = await apiClient.get(`/mentorships/${relationshipId}/messages`);
    const data = res.data?.data || res.data;
    return (data?.messages || data || []) as ChatMessage[];
  },

  sendMessage: async (relationshipId: string, body: string) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/messages`, { body });
    return res.data?.data || res.data;
  },

  markRead: async (relationshipId: string) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/messages/read`);
    return res.data?.data || res.data;
  },
};
