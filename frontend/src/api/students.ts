import { apiClient } from './client';
import type { StudentProfile, MentorProfile, MentorshipRequest, MentorshipRelationship, Meeting, PaginatedResponse } from '@/types';

export const studentsApi = {
  getProfile: (studentId: string) =>
    apiClient.get<StudentProfile>(`/students/${studentId}/profile`).then((r) => r.data),

  updateProfile: (studentId: string, data: Partial<StudentProfile>) =>
    apiClient.put<StudentProfile>(`/students/${studentId}/profile`, data).then((r) => r.data),

  getSuggestedMentors: (studentId: string) =>
    apiClient.get<MentorProfile[]>(`/students/${studentId}/suggested-mentors`).then((r) => r.data),

  browseMentors: (params: { industry?: string; skill?: string; available?: boolean; page?: number }) =>
    apiClient.get<PaginatedResponse<MentorProfile>>('/mentors', { params }).then((r) => r.data),

  sendRequest: (studentId: string, data: {
    mentorId: string;
    problemStatement: string;
    careerGoal: string;
    expectedOutcome: string;
  }) => apiClient.post<MentorshipRequest>(`/students/${studentId}/requests`, data).then((r) => r.data),

  getRequests: (studentId: string) =>
    apiClient.get<MentorshipRequest[]>(`/students/${studentId}/requests`).then((r) => r.data),

  getRelationship: (studentId: string) =>
    apiClient.get<MentorshipRelationship>(`/students/${studentId}/relationship`).then((r) => r.data),

  getMeetings: (studentId: string) =>
    apiClient.get<Meeting[]>(`/students/${studentId}/meetings`).then((r) => r.data),

  confirmMeeting: (meetingId: string) =>
    apiClient.post(`/meetings/${meetingId}/student-confirm`).then((r) => r.data),
};
