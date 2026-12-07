import { apiClient } from './client';

export interface MentorshipSessionItem {
  id: string;
  relationship_id: string;
  topic?: string | null;
  scheduled_at?: string | null;
  duration_minutes?: number | null;
  status: string;
  mentor_confirmed?: boolean;
  student_confirmed?: boolean;
  action_items?: string[];
  discussion_summary?: string | null;
  meeting_link?: string | null;
}

export interface ProgressEntry {
  id: string;
  relationship_id: string;
  goal_title: string;
  milestone?: string | null;
  notes?: string | null;
  progress_percent?: number;
  task_completed?: boolean;
  created_at?: string | null;
}

export interface SessionMetricsResponse {
  metrics: {
    relationship_count: number;
    total_sessions: number;
    conducted_sessions: number;
    scheduled_sessions: number;
    attendance_rate: number;
  };
  next_session: MentorshipSessionItem | null;
}

export interface SkillBridgeResponse {
  paired?: boolean;
  alignment_percent?: number;
  next_topic?:
    | string
    | {
        title: string;
        reason?: string;
        focus_skill?: string | null;
        agenda?: string[];
      }
    | null;
  rings?: {
    shared_core?: string[];
    bridged?: string[];
    in_progress?: string[];
    target_gaps?: string[];
  };
  [key: string]: unknown;
}

export const mentorshipsApi = {
  getSessions: (relationshipId: string): Promise<MentorshipSessionItem[]> =>
    apiClient
      .get<{ data: { sessions: MentorshipSessionItem[] } }>(`/v1/mentorships/${relationshipId}/sessions`)
      .then((r) => r.data.data.sessions || []),

  createSession: (
    relationshipId: string,
    data: { topic: string; scheduled_at: string; duration_minutes?: number; notes?: string },
  ) =>
    apiClient
      .post<{ data: { session: MentorshipSessionItem } }>(`/v1/mentorships/${relationshipId}/sessions`, data)
      .then((r) => r.data.data.session),

  confirmAttendance: (sessionId: string) =>
    apiClient
      .post(`/v1/sessions/${sessionId}/attendance`, { confirmed: true })
      .then((r) => r.data),

  logSession: (
    sessionId: string,
    data: { discussion_summary: string; action_items?: string[]; duration_minutes?: number },
  ) => apiClient.post(`/v1/sessions/${sessionId}/log`, data).then((r) => r.data),

  getProgress: (relationshipId: string): Promise<ProgressEntry[]> =>
    apiClient
      .get<{ data: { progress: ProgressEntry[] } }>(`/v1/mentorships/${relationshipId}/progress`)
      .then((r) => r.data.data.progress || []),

  getProgressReports: (relationshipId: string): Promise<ProgressEntry[]> =>
    apiClient
      .get<{ data: { reports: ProgressEntry[] } }>(`/v1/mentorships/${relationshipId}/progress-reports`)
      .then((r) => r.data.data.reports || []),

  submitProgressUpdate: (
    relationshipId: string,
    data: {
      goal_title: string;
      milestone?: string;
      notes?: string;
      progress_percent?: number;
      task_completed?: boolean;
    },
  ) => apiClient.post(`/v1/mentorships/${relationshipId}/progress`, data).then((r) => r.data),

  getSessionMetrics: (): Promise<SessionMetricsResponse> =>
    apiClient
      .get<{ data: SessionMetricsResponse }>('/v1/dashboard/me/session-metrics')
      .then((r) => r.data.data),

  getSkillBridge: (relationshipId?: string): Promise<SkillBridgeResponse> =>
    apiClient
      .get<{ data: SkillBridgeResponse }>('/v1/dashboard/me/skill-bridge', {
        params: relationshipId ? { relationship_id: relationshipId } : undefined,
      })
      .then((r) => r.data.data),

  requestReallotment: (
    relationshipId: string,
    reason_category: 'mentor_unresponsive' | 'domain_pivot' | 'scheduling_conflict' | 'lost_contact' | 'other',
    detailed_justification: string,
  ) =>
    apiClient
      .post(`/v1/mentorships/${relationshipId}/reallotment-requests`, {
        reason_category,
        detailed_justification,
      })
      .then((r) => r.data),
};
