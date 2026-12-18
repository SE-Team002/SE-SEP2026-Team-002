import { apiClient } from './client';

export interface MeStudentProfile {
  user_id?: string;
  cohort?: string;
  program?: string;
  academic_level?: string;
  skills: string[];
  career_interests: string[];
  target_roles: string[];
  target_industries: string[];
  preferred_domains: string[];
  preferred_slots: string[];
  mentoring_needs?: string | null;
  current_position?: string | null;
  resume_url?: string | null;
  cgpa?: number | null;
  bio?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  has_active_mentor?: boolean;
  seeking_mentor: boolean;
  [key: string]: unknown;
}

export interface SuggestedMentorItem {
  id: string;
  display_name: string;
  email: string;
  category?: string | null;
  degree_track?: string | null;
  graduation_year?: number | null;
  current_role?: string | null;
  company?: string | null;
  industry?: string | null;
  years_experience?: number;
  skills: string[];
  specializations: string[];
  bio?: string | null;
  is_available: boolean;
  is_verified: boolean;
  max_mentees: number;
  active_mentee_count: number;
  available_slots: string[];
  available_slots_count: number;
  remaining_request_slots: number;
  is_inbox_frozen: boolean;
  is_open: boolean;
  shared_skills: string[];
  shared_skill_count: number;
  cosine_similarity: number;
  match_score: number;
  match_percent: number;
  match_breakdown: {
    skills_overlap: number;
    slot_overlap: number;
    goal_overlap: number;
    cosine_similarity: number;
  };
  has_open_request: boolean;
  open_request_id?: string | null;
  open_request_status?: string | null;
}

export interface BackendMentorshipRequest {
  id: string;
  student_id: string;
  mentor_id: string;
  problem_statement: string;
  request_summary?: string;
  career_goal?: string | null;
  expected_outcome?: string | null;
  requested_topics?: string[];
  requested_skills?: string[];
  status: string;
  flow_status?: string;
  relationship_id?: string | null;
  relationship_status?: string | null;
  mentor_response?: string | null;
  admin_notes?: string | null;
  admin_decided_at?: string | null;
  submitted_at?: string | null;
  mentor?: {
    id: string;
    display_name: string;
    email: string;
    current_role?: string | null;
    company?: string | null;
    industry?: string | null;
    skills?: string[];
  } | null;
  student?: {
    id: string;
    display_name: string;
    email: string;
    program?: string | null;
    academic_level?: string | null;
    skills?: string[];
    career_interests?: string[];
    target_roles?: string[];
    target_industries?: string[];
    preferred_slots?: string[];
    mentoring_needs?: string | null;
    current_position?: string | null;
    resume_url?: string | null;
  } | null;
}

/** Student details shown to mentors and admins in the read-only profile popup. */
export interface StudentDetails {
  id: string;
  display_name: string;
  email?: string | null;
  program?: string | null;
  academic_level?: string | null;
  cohort?: string | null;
  current_position?: string | null;
  cgpa?: number | null;
  bio?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  skills?: string[];
  career_interests?: string[];
  target_roles?: string[];
  target_industries?: string[];
  preferred_domains?: string[];
  preferred_slots?: string[];
  mentoring_needs?: string | null;
  resume_url?: string | null;
}

export interface StudentResumeCheck {
  resume_url: string | null;
  accessible: boolean;
  status: 'public' | 'restricted' | 'not_found' | 'unavailable' | 'invalid';
  message?: string | null;
}

export const studentsApi = {
  /** Re-checks the student's Drive link with Google before handing it out. */
  getStudentResume: (studentId: string): Promise<StudentResumeCheck> =>
    apiClient
      .get<{ data: StudentResumeCheck }>(`/v1/students/${studentId}/resume`)
      .then((r) => r.data.data),

  getMeProfile: (): Promise<MeStudentProfile | null> =>
    apiClient
      .get<{ data: { profile: MeStudentProfile | null } }>('/v1/students/me/profile')
      .then((r) => r.data.data.profile),

  updateMeProfile: (data: Partial<MeStudentProfile>) =>
    apiClient
      .put<{ profile: MeStudentProfile; message?: string }>('/v1/students/me/profile', data)
      .then((r) => r.data.profile),

  getMeSuggestedMentors: (limit = 20): Promise<SuggestedMentorItem[]> =>
    apiClient
      .get<{ data: { mentors: SuggestedMentorItem[] } }>('/v1/students/me/suggested-mentors', {
        params: { limit },
      })
      .then((r) => r.data.data.mentors || []),

  browseMentors: (params?: { industry?: string; skill?: string; available?: boolean; page?: number; per_page?: number }) =>
    apiClient
      .get<{ data: { mentors: SuggestedMentorItem[]; pagination: Record<string, unknown> } }>('/v1/mentors', { params })
      .then((r) => r.data.data),

  sendMeRequest: (data: {
    mentor_id: string;
    problem_statement: string;
    career_goal?: string;
    expected_outcome?: string;
    requested_topics?: string[];
    requested_skills?: string[];
  }) =>
    apiClient
      .post<{ data: { request: BackendMentorshipRequest } }>('/v1/students/me/mentorship-requests', data)
      .then((r) => r.data.data.request),

  getMeRequests: (): Promise<BackendMentorshipRequest[]> =>
    apiClient
      .get<{ data: { requests: BackendMentorshipRequest[] } }>('/v1/students/me/mentorship-requests')
      .then((r) => r.data.data.requests || []),

  getMeMentorshipSummary: () =>
    apiClient
      .get<{ data: Record<string, unknown> }>('/v1/students/me/mentorship-summary')
      .then((r) => r.data.data),

  getMeMentorship: () =>
    apiClient
      .get<{
        data: {
          mentorship: Record<string, unknown> | null;
          mentor: Record<string, unknown> | null;
          sessions?: Record<string, unknown>[];
          pending_allotment?: Record<string, unknown> | null;
          pending_mentor?: Record<string, unknown> | null;
        };
      }>('/v1/students/me/mentorship')
      .then((r) => ({
        relationship: r.data.data.mentorship || null,
        mentor: r.data.data.mentor || null,
        sessions: r.data.data.sessions || [],
        pendingAllotment: r.data.data.pending_allotment || null,
        pendingMentor: r.data.data.pending_mentor || null,
      })),
};
