import { apiClient } from './client';
import type { BackendMentorshipRequest } from './students';

export interface MeMentorProfile {
  user_id?: string;
  category?: string;
  degree_track?: string | null;
  graduation_year?: number | null;
  current_role: string;
  company: string;
  industry: string;
  years_experience: number;
  skills: string[];
  specializations: string[];
  availability?: Record<string, unknown> | string[];
  available_slots?: string[];
  bio?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  is_available: boolean;
  max_mentees: number;
  active_mentee_count?: number;
  preferred_communication?: string;
  is_verified?: boolean;
  [key: string]: unknown;
}

export interface MentorMenteeItem {
  relationship: {
    id: string;
    status: string;
    started_at?: string | null;
  };
  student: {
    id: string;
    display_name: string;
    email: string;
    program?: string | null;
    academic_level?: string | null;
    skills?: string[];
    career_interests?: string[];
    target_roles?: string[];
    target_industries?: string[];
    preferred_domains?: string[];
    preferred_slots?: string[];
    mentoring_needs?: string | null;
    current_position?: string | null;
    resume_url?: string | null;
  } | null;
  session_summary?: {
    total: number;
    completed: number;
  };
}

export interface MentorAllotmentItem {
  relationship: {
    id: string;
    status: string;
    started_at?: string | null;
  };
  student: {
    id: string;
    display_name: string;
    email: string;
    program?: string | null;
    academic_level?: string | null;
    skills?: string[];
    career_interests?: string[];
    target_roles?: string[];
    target_industries?: string[];
    preferred_domains?: string[];
    preferred_slots?: string[];
    mentoring_needs?: string | null;
    current_position?: string | null;
    resume_url?: string | null;
  } | null;
}

export const mentorsApi = {
  getMeProfile: (): Promise<MeMentorProfile | null> =>
    apiClient
      .get<{ data: { profile: MeMentorProfile | null } }>('/v1/mentors/me/profile')
      .then((r) => r.data.data.profile),

  updateMeProfile: (data: Partial<MeMentorProfile>) =>
    apiClient
      .put<{ profile: MeMentorProfile; message?: string }>('/v1/mentors/me/profile', data)
      .then((r) => r.data.profile),

  getMeRequests: (): Promise<BackendMentorshipRequest[]> =>
    apiClient
      .get<{ data: { requests: BackendMentorshipRequest[] } }>('/v1/mentors/me/mentorship-requests')
      .then((r) => r.data.data.requests || []),

  respondToRequest: (requestId: string, decision: 'accept' | 'decline', message?: string) =>
    apiClient
      .post(`/v1/mentorship-requests/${requestId}/mentor-decision`, {
        decision,
        ...(message ? { message } : {}),
      })
      .then((r) => r.data),

  getMeMentees: (): Promise<MentorMenteeItem[]> =>
    apiClient
      .get<{ data: { mentees: MentorMenteeItem[] } }>('/v1/mentors/me/mentees')
      .then((r) => r.data.data.mentees || []),

  getAllotments: (): Promise<MentorAllotmentItem[]> =>
    apiClient
      .get<{ data: { allotments: MentorAllotmentItem[] } }>('/v1/mentors/me/allotments')
      .then((r) => r.data.data.allotments || []),

  acceptAllotment: (relationshipId: string) =>
    apiClient.post(`/v1/mentorships/${relationshipId}/accept`).then((r) => r.data),

  rejectAllotment: (relationshipId: string, reason: string) =>
    apiClient
      .post(`/v1/mentorships/${relationshipId}/reject`, { reason })
      .then((r) => r.data),
};
