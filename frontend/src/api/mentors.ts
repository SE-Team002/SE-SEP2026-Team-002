import { apiClient } from './client';
import type { MentorProfile, MentorshipRequest, MentorshipRelationship, Meeting, ProgressReport, PaginatedResponse } from '@/types';

export const mentorsApi = {
  getProfile: (mentorId: string) =>
    apiClient.get<MentorProfile>(`/mentors/${mentorId}/profile`).then((r) => r.data),

  updateProfile: (mentorId: string, data: Partial<MentorProfile>) =>
    apiClient.put<MentorProfile>(`/mentors/${mentorId}/profile`, data).then((r) => r.data),

  getIncomingRequests: (mentorId: string) =>
    apiClient.get<MentorshipRequest[]>(`/mentors/${mentorId}/requests`).then((r) => r.data),

  respondToRequest: (requestId: string, decision: 'accept' | 'reject', message?: string) =>
    apiClient.post<MentorshipRequest>(`/requests/${requestId}/mentor-respond`, { decision, message }).then((r) => r.data),

  getRelationships: (mentorId: string) =>
    apiClient.get<MentorshipRelationship[]>(`/mentors/${mentorId}/relationships`).then((r) => r.data),

  getMeetings: (mentorId: string) =>
    apiClient.get<Meeting[]>(`/mentors/${mentorId}/meetings`).then((r) => r.data),

  confirmMeeting: (meetingId: string) =>
    apiClient.post(`/meetings/${meetingId}/mentor-confirm`).then((r) => r.data),

  submitProgressReport: (relationshipId: string, data: Omit<ProgressReport, 'id' | 'mentorId' | 'reportDate'>) =>
    apiClient.post<ProgressReport>(`/relationships/${relationshipId}/progress-reports`, data).then((r) => r.data),

  getProgressReports: (relationshipId: string) =>
    apiClient.get<ProgressReport[]>(`/relationships/${relationshipId}/progress-reports`).then((r) => r.data),
};
