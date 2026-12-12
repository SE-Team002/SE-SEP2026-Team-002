import { apiClient } from './client';

export interface AppNotification {
  id: string;
  event: string;
  title: string;
  body: string;
  link: string | null;
  is_read: boolean;
  created_at: string | null;
  read_at: string | null;
}

export interface NotificationList {
  notifications: AppNotification[];
  unread_count: number;
  email_notifications: boolean;
}

export const notificationsApi = {
  list: (limit = 30) =>
    apiClient
      .get<{ data: NotificationList }>('/v1/notifications', { params: { limit } })
      .then((r) => r.data.data),

  markRead: (id: string) => apiClient.post(`/v1/notifications/${id}/read`).then(() => undefined),

  markAllRead: () => apiClient.post('/v1/notifications/read-all').then(() => undefined),

  remove: (id: string) => apiClient.delete(`/v1/notifications/${id}`).then(() => undefined),

  clearAll: () => apiClient.delete('/v1/notifications').then(() => undefined),

  setEmailEnabled: (enabled: boolean) =>
    apiClient
      .put<{ data: { email_notifications: boolean } }>('/v1/notifications/settings', {
        email_notifications: enabled,
      })
      .then((r) => r.data.data.email_notifications),
};
