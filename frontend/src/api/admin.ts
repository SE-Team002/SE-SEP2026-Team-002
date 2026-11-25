import { apiClient } from './client';

export const adminApi = {
  getStats: async () => {
    const res = await apiClient.get('/admin/dashboard/statistics');
    return res.data?.data || res.data;
  },

  getActivityHeatmap: async (params?: { year?: number; term?: string; type?: string; role?: string }) => {
    const res = await apiClient.get('/admin/dashboard/activity', { params });
    return res.data?.data || res.data;
  },

  getMentorshipRequests: async (status: string = 'all') => {
    const res = await apiClient.get('/admin/mentorship-requests', { params: { status } });
    const data = res.data?.data || res.data;
    return (data?.requests || data || []);
  },

  decideMentorshipRequest: async (requestId: string, decision: 'approve' | 'reject', notes?: string) => {
    const res = await apiClient.post(`/admin/mentorship-requests/${requestId}/decision`, {
      decision,
      notes,
    });
    return res.data?.data || res.data;
  },

  getConnections: async () => {
    const res = await apiClient.get('/admin/connections');
    const data = res.data?.data || res.data;
    return (data?.connections || data || []);
  },

  getAllMentors: async (params?: { category?: string; verified?: boolean; page?: number }) => {
    const res = await apiClient.get('/admin/mentors', { params });
    const data = res.data?.data || res.data;
    return (data?.mentors || data || []);
  },

  onboardMentor: async (payload: {
    display_name: string;
    email: string;
    password?: string;
    category?: string;
    current_role: string;
    company: string;
    industry: string;
    skills?: string[];
  }) => {
    const res = await apiClient.post('/admin/mentors', payload);
    return res.data?.data || res.data;
  },

  addExternalMentor: async (payload: {
    display_name: string;
    email: string;
    password?: string;
    current_role: string;
    company: string;
    industry: string;
    skills?: string[];
  }) => {
    const res = await apiClient.post('/admin/mentors/external', payload);
    return res.data?.data || res.data;
  },

  verifyMentor: async (mentorId: string) => {
    const res = await apiClient.post(`/admin/mentors/${mentorId}/verify`);
    return res.data?.data || res.data;
  },

  getAllParticipants: async () => {
    const res = await apiClient.get('/admin/participants');
    const data = res.data?.data || res.data;
    return (data?.participants || data || []);
  },

  getReportsSummary: async () => {
    const res = await apiClient.get('/admin/reports/summary');
    return res.data?.data || res.data;
  },

  getProgressReports: async (params?: { overall_progress?: string; relationship_id?: string }) => {
    const res = await apiClient.get('/admin/progress-reports', { params });
    return res.data?.data || res.data;
  },

  exportReportCsv: async () => {
    const res = await apiClient.get('/admin/reports/export.csv', {
      responseType: 'blob',
    });
    return res.data;
  },

  getReallotmentRequests: async () => {
    const res = await apiClient.get('/admin/reallotment-requests');
    const data = res.data?.data || res.data;
    return (data?.requests || data || []);
  },

  approveReallotment: async (requestId: string, note?: string) => {
    const res = await apiClient.post(`/admin/reallotment-requests/${requestId}/approve`, { note });
    return res.data?.data || res.data;
  },

  declineReallotment: async (requestId: string, reason: string) => {
    const res = await apiClient.post(`/admin/reallotment-requests/${requestId}/decline`, { reason });
    return res.data?.data || res.data;
  },
};
