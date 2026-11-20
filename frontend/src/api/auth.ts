import { apiClient } from './client';
import type { User } from '@/types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export const authApi = {
  login: async (payload: LoginPayload): Promise<LoginResponse> => {
    const res = await apiClient.post('/auth/login', payload);
    const data = res.data?.data || res.data;
    const rawUser = data?.user || {};
    const token = data?.access_token || data?.token || '';

    const user: User = {
      id: rawUser.id || 'user-id',
      email: rawUser.email || payload.email,
      name: rawUser.display_name || rawUser.name || 'User',
      role: rawUser.role || 'student',
      createdAt: rawUser.created_at || new Date().toISOString(),
    };

    return { token, user };
  },

  register: async (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'mentor';
  }): Promise<LoginResponse> => {
    const res = await apiClient.post('/auth/register', {
      display_name: payload.name,
      email: payload.email,
      password: payload.password,
      role: payload.role,
    });
    const data = res.data?.data || res.data;
    const rawUser = data?.user || {};
    const token = data?.access_token || data?.token || '';

    const user: User = {
      id: rawUser.id || 'user-id',
      email: rawUser.email || payload.email,
      name: rawUser.display_name || payload.name,
      role: rawUser.role || payload.role,
      createdAt: rawUser.created_at || new Date().toISOString(),
    };

    return { token, user };
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Ignore network errors on logout
    }
  },

  me: async (): Promise<User> => {
    const res = await apiClient.get('/auth/me');
    const raw = res.data?.user || res.data;
    return {
      id: raw.id || 'user-id',
      email: raw.email || '',
      name: raw.display_name || raw.name || 'User',
      role: raw.role || 'student',
      createdAt: raw.created_at || new Date().toISOString(),
    };
  },
};
