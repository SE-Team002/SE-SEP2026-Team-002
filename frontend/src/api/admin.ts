import { apiClient } from './client';
import type { MentorshipRequest, MentorProfile, PlatformStats, PaginatedResponse, User } from '@/types';

export const adminApi = {
  getStats: () =>
    apiClient.get<PlatformStats>('/admin/stats').then((r) => r.data),

  getPendingRequests: (params?: { page?: number; pageSize?: number }) =>
    apiClient.get<PaginatedResponse<MentorshipRequest>>('/admin/requests/pending', { params }).then((r) => r.data),

  getAllRequests: (params?: { status?: string; page?: number }) =>
    apiClient.get<PaginatedResponse<MentorshipRequest>>('/admin/requests', { params }).then((r) => r.data),

  approveRequest: (requestId: string, notes?: string) =>
    apiClient.post<MentorshipRequest>(`/admin/requests/${requestId}/approve`, { notes }).then((r) => r.data),

  rejectRequest: (requestId: string, reason: string) =>
    apiClient.post<MentorshipRequest>(`/admin/requests/${requestId}/reject`, { reason }).then((r) => r.data),

  getAllMentors: (params?: { category?: string; source?: string; verified?: boolean; page?: number }) =>
    apiClient.get<PaginatedResponse<MentorProfile>>('/admin/mentors', { params }).then((r) => r.data),

  addExternalMentor: (data: Partial<MentorProfile> & { name: string; email: string; password?: string }) =>
    apiClient.post<MentorProfile>('/admin/mentors/external', data).then((r) => r.data),

  onboardMentor: (data: Partial<MentorProfile> & { name: string; email: string; password?: string }) =>
    apiClient.post<MentorProfile>('/admin/mentors', data).then((r) => r.data),

  verifyMentor: (mentorId: string) =>
    apiClient.post(`/admin/mentors/${mentorId}/verify`).then((r) => r.data),

  getAllUsers: (params?: { role?: string; page?: number }) =>
    apiClient.get<PaginatedResponse<User>>('/admin/users', { params }).then((r) => r.data),

  terminateRelationship: (relationshipId: string, reason: string) =>
    apiClient.post(`/admin/relationships/${relationshipId}/terminate`, { reason }).then((r) => r.data),

  getReports: () =>
    apiClient.get('/admin/reports').then((r) => r.data),
};
