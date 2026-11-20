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
  max_mentees?: number;
  active_mentee_count?: number;
  preferred_communication?: string;
}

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

  respondToRequest: async (requestId: string, decision: 'accepted' | 'declined', reason?: string) => {
    const res = await apiClient.post(`/mentorship-requests/${requestId}/mentor-decision`, {
      decision,
      rejection_reason: reason,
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

  confirmAttendance: async (sessionId: string) => {
    const res = await apiClient.post(`/sessions/${sessionId}/attendance`);
    return res.data?.data || res.data;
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
