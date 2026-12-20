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

export interface TranscriptAnalysis {
  source_type: 'academic' | 'meeting' | 'mixed';
  summary: string;
  strong_skills: string[];
  focus_gap_skills: string[];
  topics: string[];
  milestones: { title: string; domain: string; timeframe: string; rationale: string }[];
  lessons: { title: string; focus_skill: string; objective: string; minutes: number }[];
}

export const aiApi = {
  /** Mentor only: read a mentee transcript with AI (strengths, gaps, milestones, lessons). */
  analyzeTranscript: (
    relationshipId: string,
    payload: { text: string; is_new_mentee?: boolean },
  ): Promise<TranscriptAnalysis> =>
    apiClient
      .post<{ data: TranscriptAnalysis }>(
        `/v1/mentorships/${relationshipId}/transcript/ai-analyze`,
        payload,
      )
      .then((r) => r.data.data),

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
