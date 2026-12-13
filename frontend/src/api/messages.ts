import { apiClient } from './client';
import type { Message } from '@/types';

export interface ApiEnvelope<T> {
  success: boolean;
  status: string;
  message?: string;
  data: T;
}

export interface PersonBrief {
  id: string;
  display_name: string;
  email: string;
  role: string;
  account_status?: string;
  current_role?: string;
  company?: string;
  cohort?: string;
  program?: string;
}

export interface RelationshipBrief {
  id: string;
  status: string;
  started_at: string;
  ended_at?: string | null;
  request_id?: string | null;
}

export interface StudentMentorshipData {
  mentorship: RelationshipBrief | null;
  mentor: PersonBrief | null;
  pending_allotment?: RelationshipBrief | null;
}

export interface MentorMentee {
  relationship: RelationshipBrief;
  student: PersonBrief;
  connection_status: string;
  session_summary: { total: number; completed: number };
}

export interface MessagesPage {
  messages: Message[];
  pagination: { page: number; per_page: number; total: number; pages: number };
}

function unwrap<T>(envelope: ApiEnvelope<T>): T {
  return envelope.data;
}

export const messagesApi = {
  getStudentMentorship: (): Promise<StudentMentorshipData> =>
    apiClient
      .get<ApiEnvelope<StudentMentorshipData>>('/students/me/mentorship')
      .then((r) => unwrap(r.data)),

  getMentorMentees: (): Promise<MentorMentee[]> =>
    apiClient
      .get<ApiEnvelope<{ mentees: MentorMentee[] }>>('/mentors/me/mentees')
      .then((r) => unwrap(r.data).mentees),

  /** Most recent page of the conversation, oldest first. */
  getMessages: (relationshipId: string): Promise<Message[]> =>
    apiClient
      .get<ApiEnvelope<MessagesPage>>(`/mentorships/${relationshipId}/messages`, {
        params: { latest: true, per_page: 100 },
      })
      .then((r) => unwrap(r.data).messages),

  /** Messages sent after `since` (ISO timestamp), used for polling. */
  getMessagesSince: (relationshipId: string, since: string): Promise<Message[]> =>
    apiClient
      .get<ApiEnvelope<MessagesPage>>(`/mentorships/${relationshipId}/messages`, {
        params: { since, per_page: 100 },
      })
      .then((r) => unwrap(r.data).messages),

  sendMessage: (relationshipId: string, body: string): Promise<Message> =>
    apiClient
      .post<ApiEnvelope<{ message: Message }>>(`/mentorships/${relationshipId}/messages`, { body })
      .then((r) => unwrap(r.data).message),

  uploadAttachment: (relationshipId: string, file: File, body?: string): Promise<Message> => {
    const formData = new FormData();
    formData.append('file', file);
    if (body?.trim()) formData.append('body', body.trim());

    return apiClient
      .post<ApiEnvelope<{ message: Message }>>(
        `/mentorships/${relationshipId}/attachments`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      )
      .then((r) => unwrap(r.data).message);
  },

  markRead: (relationshipId: string): Promise<unknown> =>
    apiClient.post(`/mentorships/${relationshipId}/messages/read`).then((r) => r.data),
};
