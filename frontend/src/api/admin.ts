import type { StudentDetails } from './students';
import { apiClient } from './client';

export interface HeatmapCell {
  dayIndex: number;
  weekIndex: number;
  dayName: string;
  date: string;
  isoDate: string;
  level: 0 | 1 | 2 | 3 | 4;
  count: number;
  meetingsCount: number;
  messagesCount: number;
}

export interface DashboardActivityResponse {
  year: number;
  term: 'jan' | 'may' | 'sep';
  type: 'all' | 'meetings' | 'messages';
  role: 'all' | 'mentees' | 'mentors';
  total_contributions: number;
  mutual_sessions: number;
  messages_count: number;
  matrix: HeatmapCell[][];
}

export interface AdminParticipant {
  id: string;
  display_name: string;
  email: string;
  role: 'student' | 'mentor' | 'admin';
  account_status: string;
  created_at?: string | null;
  /** Present for students: their full profile. */
  student_profile?: Omit<StudentDetails, 'id' | 'display_name' | 'email'> | null;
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

export interface AdminBrief {
  id?: string;
  display_name?: string | null;
  email?: string | null;
}

export interface AdminProgressReport {
  id: string;
  relationship_id?: string;
  goal_title?: string | null;
  milestone?: string | null;
  notes?: string | null;
  progress_percent?: number | null;
  task_completed?: boolean;
  overall_progress?: string | null;
  created_at?: string | null;
  student?: AdminBrief | null;
  mentor?: AdminBrief | null;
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
  getAllUsers:(params?: { role?: string; search?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{ data: { participants: AdminParticipant[]; pagination: Record<string, unknown> } }>(
        '/v1/admin/participants',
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

  setMentorAccountStatus: (mentorId: string, account_status: 'active' | 'suspended' | 'deactivated') =>
    apiClient.patch(`/v1/admin/mentors/${mentorId}`, { account_status }).then((r) => r.data),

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

  getReportsSummary: (params?: { from?: string; to?: string }) =>
    apiClient
      .get<{ data: Record<string, unknown> }>('/v1/admin/reports/summary', { params })
      .then((r) => r.data.data),

  getProgressReports: (params?: { overall_progress?: string; page?: number; per_page?: number }) =>
    apiClient
      .get<{
        data: {
          reports: AdminProgressReport[];
          session_feedback: Record<string, unknown>[];
          pagination: Record<string, unknown>;
        };
      }>('/v1/admin/progress-reports', { params })
      .then((r) => r.data.data),

  getDashboardActivity: (params: {
    year: number;
    term: 'jan' | 'may' | 'sep';
    type: 'all' | 'meetings' | 'messages';
    role: 'all' | 'mentees' | 'mentors';
  }): Promise<DashboardActivityResponse> =>
    apiClient
      .get<{ data: DashboardActivityResponse }>('/v1/admin/dashboard/activity', { params })
      .then((r) => r.data.data),

  exportCsv: (params?: { from?: string; to?: string }) =>
    apiClient
      .get<Blob>('/v1/admin/reports/export.csv', { params, responseType: 'blob' })
      .then((r) => r.data),

  getExecutivePack: (params?: { from?: string; to?: string }) =>
    apiClient
      .get<{ data: Record<string, unknown> }>('/v1/admin/reports/executive-pack', { params })
      .then((r) => r.data.data),

  getParticipantsPack: () =>
    apiClient
      .get<{ data: Record<string, unknown> }>('/v1/admin/reports/participants-pack')
      .then((r) => r.data.data),

  getAllotmentsPack: () =>
    apiClient
      .get<{ data: Record<string, unknown> }>('/v1/admin/reports/allotments-pack')
      .then((r) => r.data.data),

  getReallotmentRequests: () =>
    apiClient
      .get<{ data: { reallotment_requests: Record<string, unknown>[] } }>('/v1/admin/reallotment-requests')
      .then((r) => r.data.data.reallotment_requests || []),

  approveReallotment: (requestId: string, adminNotes?: string, usePreferred = false) =>
    apiClient
      .post(`/v1/admin/reallotment-requests/${requestId}/approve`, {
        ...(adminNotes ? { admin_notes: adminNotes } : {}),
        ...(usePreferred ? { use_preferred: true } : {}),
      })
      .then((r) => r.data),

  declineReallotment: (requestId: string, reason: string) =>
    apiClient
      .post(`/v1/admin/reallotment-requests/${requestId}/decline`, { admin_notes: reason })
      .then((r) => r.data),
};
