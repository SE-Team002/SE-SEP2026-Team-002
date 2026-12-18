import { apiClient } from './client';

export interface SessionPrepDraft {
  message: string;
  questions: string[];
}

export interface SessionPlanSuggestion {
  title: string;
  objective: string;
  agenda: string[];
  focus_skill?: string | null;
}

export interface StudyGuideSuggestion {
  title: string;
  category?: string | null;
  focus_skill?: string | null;
  note?: string;
  search_query?: string;
}

export const aiApi = {
  /** Draft a session-prep message and questions for the student or mentor. */
  draftSessionPrep: (
    relationshipId: string,
    payload?: { note?: string; intent?: string },
  ): Promise<SessionPrepDraft> =>
    apiClient
      .post<{ data: SessionPrepDraft }>(
        `/v1/mentorships/${relationshipId}/session-prep/ai-draft`,
        payload || {},
      )
      .then((r) => r.data.data),

  /** Mentor only: suggest a title, objective and agenda for the next session. */
  suggestSessionPlan: (
    relationshipId: string,
    payload?: { focus_skill?: string; note?: string },
  ): Promise<SessionPlanSuggestion> =>
    apiClient
      .post<{ data: SessionPlanSuggestion }>(
        `/v1/mentorships/${relationshipId}/session-plan/ai-suggest`,
        payload || {},
      )
      .then((r) => r.data.data),

  /** Mentor only: suggest study guides to share with this mentee. */
  suggestStudyGuides: (
    relationshipId: string,
    payload?: { categories?: string[] },
  ): Promise<{ guides: StudyGuideSuggestion[] }> =>
    apiClient
      .post<{ data: { guides: StudyGuideSuggestion[] } }>(
        `/v1/mentorships/${relationshipId}/study-guides/ai-suggest`,
        payload || {},
      )
      .then((r) => r.data.data),
};
