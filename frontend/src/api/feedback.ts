import { apiClient } from './client';
import type { SessionLog } from '@/types';

export const sessionLogApi = {
  submitSessionLog: (meetingId: string, data: {
    sessionTopic: string;
    notes?: string;
  }) => apiClient.post<SessionLog>(`/meetings/${meetingId}/log`, data).then((r) => r.data),

  getSessionLog: (meetingId: string) =>
    apiClient.get<SessionLog>(`/meetings/${meetingId}/log`).then((r) => r.data),

  requestReallotment: (data: {
    relationshipId: string;
    reason: 'mentor_unresponsive' | 'infrequent_guidance' | 'goal_pivot' | 'other';
    notes?: string;
  }) => apiClient.post('/mentorship/reallot', data).then((r) => r.data),
};

export const feedbackApi = sessionLogApi;
