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

export interface SkillBridgeNode {
  skill: string;
  tier: 'shared_core' | 'bridged' | 'in_progress' | 'target_gaps';
  ring: 'inner' | 'middle' | 'outer';
  source: string;
}

export interface SkillBridgeAxis {
  skill: string;
  tier: 'shared_core' | 'bridged' | 'in_progress' | 'target_gaps';
  target_score: number;
  current_score: number;
}

export interface SkillBridgeData {
  paired: boolean;
  perspective: 'student' | 'mentor' | string;
  relationship_id: string | null;
  student_name: string | null;
  mentor_name: string | null;
  mentor_role: string | null;
  mentor_company: string | null;
  target_role: string;
  alignment_percent: number;
  counts: {
    shared_core: number;
    bridged: number;
    in_progress: number;
    target_gaps: number;
    mentor_stack_total: number;
  };
  rings: {
    shared_core: string[];
    bridged: string[];
    in_progress: string[];
    target_gaps: string[];
  };
  nodes: SkillBridgeNode[];
  axes?: SkillBridgeAxis[];
  latest_signal: {
    type: string;
    author: string;
    text: string;
    date: string | null;
  } | null;
  next_topic: {
    title: string;
    focus_skill: string | null;
    reason: string;
    source: string;
    suggested_duration_minutes: number;
    agenda: string[];
    all_gaps_bridged: boolean;
  };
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

  getSkillBridge: async (relationshipId?: string): Promise<SkillBridgeData> => {
    const res = await apiClient.get('/dashboard/me/skill-bridge', {
      params: relationshipId ? { relationship_id: relationshipId } : undefined,
    });
    return res.data?.data || res.data;
  },
};
