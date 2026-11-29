import { apiClient } from './client';
import type { BackendMentorshipRequest } from './students';

export interface BatchAllotmentPair {
  relationship_id: string | null;
  student_id: string;
  student_name: string;
  mentor_id: string;
  mentor_name: string;
  match_score: number;
  cosine_similarity: number;
  match_breakdown: {
    skills_overlap: number;
    slot_overlap: number;
    goal_overlap: number;
    cosine_similarity: number;
  };
}

export interface BatchAllotmentResult {
  dry_run: boolean;
  matched_count: number;
  unmatched_count: number;
  skipped_not_seeking_count: number;
  allotments: BatchAllotmentPair[];
  unmatched_students: Array<{
    student_id: string;
    display_name: string;
    reason: string;
  }>;
}

export interface AdminParticipant {
  id: string;
  display_name: string;
  email: string;
  role: 'student' | 'mentor' | 'admin';
  account_status: string;
  created_at?: string | null;
}

export interface AdminMentorRow {
  id: string;
  display_name: string;
  email: string;
  account_status: string;
  category?: string | null;
  current_role?: string | null;
  company?: string | null;
  industry?: string | null;
  graduation_year?: number | null;
  years_experience?: number;
  skills?: string[];
  is_available?: boolean;
  is_verified?: boolean;
  max_mentees?: number;
  active_mentee_count?: number;
  bio?: string | null;
}

export interface AdminConnectionRow {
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
  } | null;
  mentor: {
    id: string;
    display_name: string;
    email: string;
    current_role?: string | null;
    company?: string | null;
    skills?: string[];
  } | null;
  session_summary: {
    total: number;
    completed: number;
  };
  last_session_at?: string | null;
}

export const adminApi = {
  getMentorshipRequests: (params?: { status?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{ data: { requests: BackendMentorshipRequest[]; pagination: Record<string, unknown> } }>(
        '/v1/admin/mentorship-requests',
        { params },
      )
      .then((r) => r.data.data.requests || []),

  runAllotments: (payload?: { dry_run?: boolean; min_score?: number; student_ids?: string[] }): Promise<BatchAllotmentResult> =>
    apiClient
      .post<{ data: BatchAllotmentResult }>('/v1/admin/allotments/run', payload || {})
      .then((r) => r.data.data),

  getAllUsers: (params?: { role?: string; search?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{ data: { participants: AdminParticipant[]; pagination: Record<string, unknown> } }>(
        '/v1/admin/users',
        { params: { per_page: 100, ...params } },
      )
      .then((r) => r.data.data.participants || []),

  getAllMentors: (params?: { category?: string; search?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{ data: { mentors: AdminMentorRow[]; pagination: Record<string, unknown> } }>(
        '/v1/admin/mentors',
        { params: { per_page: 100, ...params } },
      )
      .then((r) => r.data.data.mentors || []),

  onboardMentor: (data: {
    email: string;
    password: string;
    display_name: string;
    current_role: string;
    company: string;
    industry: string;
    category?: string;
    skills?: string[];
    max_mentees?: number;
    bio?: string;
  }) => apiClient.post('/v1/admin/mentors', data).then((r) => r.data),

  verifyMentor: (mentorId: string, is_verified = true) =>
    apiClient.post(`/v1/admin/mentors/${mentorId}/verify`, { is_verified }).then((r) => r.data),

  getConnections: (params?: { status?: string; search?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{
        data: {
          connections: AdminConnectionRow[];
          connection_health: Record<string, number>;
          pagination: Record<string, unknown>;
        };
      }>('/v1/admin/connections', { params: { per_page: 100, ...params } })
      .then((r) => r.data.data),

  getReportsSummary: () =>
    apiClient.get<{ data: Record<string, unknown> }>('/v1/admin/reports/summary').then((r) => r.data.data),

  exportCsv: () =>
    apiClient.get<Blob>('/v1/admin/reports/export', { responseType: 'blob' }).then((r) => r.data),

  getReallotmentRequests: () =>
    apiClient
      .get<{ data: { requests: Record<string, unknown>[] } }>('/v1/admin/reallotment-requests')
      .then((r) => r.data.data.requests || []),

  approveReallotment: (requestId: string, adminNotes?: string) =>
    apiClient
      .post(`/v1/admin/reallotment-requests/${requestId}/approve`, adminNotes ? { admin_notes: adminNotes } : {})
      .then((r) => r.data),

  declineReallotment: (requestId: string, reason: string) =>
    apiClient
      .post(`/v1/admin/reallotment-requests/${requestId}/decline`, { reason })
      .then((r) => r.data),
};
