import { apiClient } from './client';

export interface ChatMessage {
  id: string;
  relationship_id: string;
  sender_id: string;
  sender_role?: string;
  sender_name?: string;
  sender?: { id: string; display_name?: string; email?: string; role?: string };
  body: string;
  attachment_url?: string | null;
  attachment_name?: string | null;
  file_type?: string | null;
  file_size?: number | null;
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

  uploadAttachment: async (relationshipId: string, file: File, body?: string) => {
    const formData = new FormData();
    formData.append('file', file);
    if (body && body.trim()) {
      formData.append('body', body.trim());
    }
    const res = await apiClient.post(`/mentorships/${relationshipId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data || res.data;
  },

  markRead: async (relationshipId: string) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/messages/read`);
    return res.data?.data || res.data;
  },
};
