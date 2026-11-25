import { apiClient } from './client';

export interface StudentProfileData {
  id?: string;
  user_id?: string;
  cohort?: string;
  academic_level?: string;
  program?: string;
  skills?: string[];
  career_interests?: string[];
  target_roles?: string[];
  target_industries?: string[];
  preferred_domains?: string[];
  preferred_slots?: string[];
  mentoring_needs?: string;
  resume_url?: string;
  has_active_mentor?: boolean;
}

export interface MentorCandidate {
  id: string;
  name?: string;
  display_name?: string;
  email: string;
  current_role?: string;
  company?: string;
  industry?: string;
  skills?: string[];
  specializations?: string[];
  bio?: string;
  degree_track?: string;
  graduation_year?: number;
  max_mentees?: number;
  active_mentee_count?: number;
  is_available?: boolean;
  available_slots?: string[];
  available_slots_count?: number;
  pending_requests_count?: number;
  remaining_request_slots?: number;
  is_inbox_frozen?: boolean;
  is_open?: boolean;
  shared_skills?: string[];
  shared_skill_count?: number;
  matched_slots?: string[];
  slot_match_count?: number;
  goal_match_count?: number;
  match_score?: number;
  match_percent?: number;
  match_breakdown?: {
    skills_overlap: number;
    slot_overlap: number;
    goal_overlap: number;
  };
  has_open_request?: boolean;
  open_request_id?: string;
  open_request_status?: string;
}

export const studentsApi = {
  getProfile: async () => {
    const res = await apiClient.get('/students/me/profile');
    return res.data?.data || res.data;
  },

  updateProfile: async (data: Partial<StudentProfileData>) => {
    const res = await apiClient.put('/students/me/profile', data);
    return res.data?.data || res.data;
  },

  browseMentors: async (params?: {
    search?: string;
    skill?: string;
    industry?: string;
    available?: boolean;
    page?: number;
    per_page?: number;
  }) => {
    const res = await apiClient.get('/mentors', { params });
    const data = res.data?.data || res.data;
    return {
      mentors: (data?.mentors || data || []) as MentorCandidate[],
      pagination: data?.pagination || { page: 1, total_items: 0, total_pages: 1 },
    };
  },

  getSuggestedMentors: async (limit?: number) => {
    const res = await apiClient.get('/students/me/suggested-mentors', {
      params: limit ? { limit } : undefined,
    });
    const data = res.data?.data || res.data;
    return (data?.mentors || []) as MentorCandidate[];
  },

  uploadResume: async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post('/students/me/resume', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data?.data || res.data;
  },

  getProgressReports: async (relationshipId: string) => {
    const res = await apiClient.get(`/mentorships/${relationshipId}/progress-reports`);
    const data = res.data?.data || res.data;
    return data?.reports || [];
  },

  getRequests: async (status: string = 'all') => {
    const res = await apiClient.get('/students/me/mentorship-requests', { params: { status } });
    const data = res.data?.data || res.data;
    return (data?.requests || data || []);
  },

  sendRequest: async (data: {
    mentorId: string;
    problemStatement: string;
    careerGoal: string;
    expectedOutcome?: string;
  }) => {
    const res = await apiClient.post('/students/me/mentorship-requests', {
      mentor_id: data.mentorId,
      problem_statement: data.problemStatement,
      career_goal: data.careerGoal,
      expected_outcome: data.expectedOutcome,
    });
    return res.data?.data || res.data;
  },

  getActiveMentorship: async () => {
    const res = await apiClient.get('/students/me/mentorship');
    return res.data?.data || res.data;
  },

  requestReallotment: async (
    relationshipId: string,
    payload: { reason_category?: string; reason?: string; detailed_justification?: string } | string
  ) => {
    const body = typeof payload === 'string'
      ? { reason_category: 'other', detailed_justification: payload }
      : {
          reason_category: payload.reason_category || 'other',
          detailed_justification: payload.detailed_justification || payload.reason || '',
        };
    const res = await apiClient.post(`/mentorships/${relationshipId}/reallotment-requests`, body);
    return res.data?.data || res.data;
  },
};
