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
  axes?: SkillRadarAxis[];
  [key: string]: unknown;
}

export interface SkillRadarAxis {
  skill: string;
  tier: string;
  target_score: number;
  current_score: number;
  evidence?: {
    sessions_completed?: number;
    tasks_completed?: number;
    latest_status?: string | null;
  };
}

export interface SessionPlanItem {
  /** Stable id of the item, e.g. "focus:docker"; used to save mentor edits. */
  key?: string | null;
  order: number;
  title: string;
  focus_skill?: string | null;
  objective?: string;
  status: 'done' | 'scheduled' | 'suggested';
  suggested_duration_minutes?: number;
  session_id?: string | null;
  scheduled_at?: string | null;
  /** True when the mentor changed the AI wording; ai_* keep the original. */
  edited_by_mentor?: boolean;
  ai_title?: string;
}

/** A free upcoming time taken from the mentor's weekly availability. */
export interface SuggestedSlot {
  /** UTC ISO time. */
  start: string;
  /** Wall-clock time in the availability timezone, e.g. 2026-12-14T18:00. */
  local: string;
  label: string;
  timezone: string;
  availability_slot: string;
}

export interface SessionPlan {
  relationship_id: string;
  target_role?: string;
  total_sessions: number;
  completed_sessions: number;
  scheduled_sessions: number;
  remaining_suggestions: number;
  next_suggested: SessionPlanItem | null;
  items: SessionPlanItem[];
  mentor_can_override?: boolean;
  suggested_slots?: SuggestedSlot[];
  /** Suggestions the mentor removed; they can be restored. */
  dismissed_items?: { key: string; title: string; focus_skill?: string | null }[];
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

  getSessionPlan: (relationshipId: string): Promise<SessionPlan> =>
    apiClient
      .get<{ data: { plan: SessionPlan } }>(`/v1/mentorships/${relationshipId}/session-plan`)
      .then((r) => r.data.data.plan),

  /** Mentor only: save an edit to one suggested session. Returns the updated plan. */
  updateSessionPlanItem: (
    relationshipId: string,
    itemKey: string,
    patch: { title?: string; objective?: string; duration_minutes?: number; dismissed?: boolean },
  ): Promise<SessionPlan> =>
    apiClient
      .patch<{ data: { plan: SessionPlan } }>(
        `/v1/mentorships/${relationshipId}/session-plan/items/${encodeURIComponent(itemKey)}`,
        patch,
      )
      .then((r) => r.data.data.plan),

  /** Mentor only: cancel a scheduled session that has not been attended. */
  cancelSession: (sessionId: string, reason?: string) =>
    apiClient
      .post<{ data: { session: MentorshipSessionItem } }>(`/v1/sessions/${sessionId}/cancel`, {
        reason: reason || undefined,
      })
      .then((r) => r.data.data.session),

  /** Mentor only: drop an edit and go back to the AI suggestion. */
  resetSessionPlanItem: (relationshipId: string, itemKey: string): Promise<SessionPlan> =>
    apiClient
      .delete<{ data: { plan: SessionPlan } }>(
        `/v1/mentorships/${relationshipId}/session-plan/items/${encodeURIComponent(itemKey)}`,
      )
      .then((r) => r.data.data.plan),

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
