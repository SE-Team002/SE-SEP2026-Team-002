import { apiClient } from './client';

export interface MentorProfileData {
  id?: string;
  user_id?: string;
  current_role?: string;
  company?: string;
  industry?: string;
  degree_track?: string;
  graduation_year?: number;
  years_experience?: number;
  skills?: string[];
  specializations?: string[];
  bio?: string;
  is_available?: boolean;
  available_slots?: string[];
  availability?: Record<string, any>;
  max_mentees?: number;
  active_mentee_count?: number;
  preferred_communication?: string;
}

export type QualitativeProgressStatus = 'on_track' | 'needs_attention' | 'excellent';

export const mentorsApi = {
  getProfile: async () => {
    const res = await apiClient.get('/mentors/me/profile');
    return res.data?.data || res.data;
  },

  updateProfile: async (data: Partial<MentorProfileData>) => {
    const res = await apiClient.put('/mentors/me/profile', data);
    return res.data?.data || res.data;
  },

  getIncomingRequests: async () => {
    const res = await apiClient.get('/mentors/me/mentorship-requests');
    const data = res.data?.data || res.data;
    return (data?.requests || data || []);
  },

  respondToRequest: async (requestId: string, decision: 'accept' | 'decline', message?: string) => {
    const res = await apiClient.post(`/mentorship-requests/${requestId}/mentor-decision`, {
      decision,
      message,
    });
    return res.data?.data || res.data;
  },

  getAllotments: async () => {
    const res = await apiClient.get('/mentors/me/allotments');
    const data = res.data?.data || res.data;
    return (data?.allotments || data || []);
  },

  getMentees: async () => {
    const res = await apiClient.get('/mentors/me/mentees');
    const data = res.data?.data || res.data;
    return (data?.mentees || data || []);
  },

  getSessions: async (relationshipId: string) => {
    const res = await apiClient.get(`/mentorships/${relationshipId}/sessions`);
    const data = res.data?.data || res.data;
    return (data?.sessions || data || []);
  },

  createSession: async (relationshipId: string, payload: {
    topic: string;
    scheduled_at: string;
    duration_minutes?: number;
    notes?: string;
  }) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/sessions`, payload);
    return res.data?.data || res.data;
  },

  confirmAttendance: async (
    sessionId: string,
    payload: { confirmed?: boolean; feedback_notes?: string; conducted_at?: string; scheduled_at?: string } = { confirmed: true }
  ) => {
    const res = await apiClient.post(`/sessions/${sessionId}/attendance`, payload);
    return res.data?.data || res.data;
  },

  createProgressReport: async (
    relationshipId: string,
    payload: {
      overall_progress: QualitativeProgressStatus;
      goals_achieved: string;
      recommendation: string;
      goal_title?: string;
    }
  ) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/progress-reports`, payload);
    return res.data?.data || res.data;
  },

  getProgressReports: async (relationshipId: string) => {
    const res = await apiClient.get(`/mentorships/${relationshipId}/progress-reports`);
    const data = res.data?.data || res.data;
    return data?.reports || [];
  },

  createProgressUpdate: async (relationshipId: string, payload: {
    goal_title: string;
    milestone?: string;
    notes?: string;
    progress_percent?: number;
    task_completed?: boolean;
  }) => {
    const res = await apiClient.post(`/mentorships/${relationshipId}/progress`, payload);
    return res.data?.data || res.data;
  },

  getProgressUpdates: async (relationshipId: string) => {
    const res = await apiClient.get(`/mentorships/${relationshipId}/progress`);
    const data = res.data?.data || res.data;
    return (data?.progress_updates || data || []);
  },
};
