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
  mentoring_needs?: string;
  has_active_mentor?: boolean;
}

export interface MentorCandidate {
  id: string;
  name: string;
  email: string;
  current_role?: string;
  company?: string;
  industry?: string;
  skills?: string[];
  degree_track?: string;
  graduation_year?: number;
  available_slots?: number;
  is_open?: boolean;
  shared_skills?: string[];
  shared_skill_count?: number;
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
