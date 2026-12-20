import { apiClient, refreshAccessToken } from './client';
import type { User, UserRole } from '@/types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  user: User;
}

export interface GoogleLoginResponse extends LoginResponse {
  isNewUser: boolean;
  accountStatus?: string;
}

interface BackendUser {
  id: string;
  display_name?: string;
  name?: string;
  email: string;
  role: UserRole;
  created_at?: string;
  avatar_url?: string;
  account_status?: string;
}

interface BackendTokenResponse {
  token?: string;
  access_token?: string;
  user: BackendUser;
}

function normalizeUser(user: BackendUser): User {
  return {
    id: user.id,
    email: user.email,
    name: user.display_name || user.name || user.email,
    role: user.role,
    createdAt: user.created_at || '',
    avatarUrl: user.avatar_url,
    accountStatus: user.account_status,
  };
}

export const authApi = {
  login: (payload: LoginPayload): Promise<LoginResponse> =>
    apiClient.post<BackendTokenResponse>('/auth/login', payload).then((r) => ({
      token: r.data.token || r.data.access_token || '',
      user: normalizeUser(r.data.user),
    })),

  register: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'student' | 'mentor';
  }): Promise<LoginResponse> =>
    apiClient.post<BackendTokenResponse>('/auth/register', payload).then((r) => ({
      token: r.data.token || r.data.access_token || '',
      user: normalizeUser(r.data.user),
    })),

  google: (
    idToken: string,
    role?: 'student' | 'mentor',
  ): Promise<GoogleLoginResponse> =>
    apiClient
      .post<BackendTokenResponse & { is_new_user?: boolean; account_status?: string }>('/auth/google', {
        id_token: idToken,
        role,
      })
      .then((r) => ({
        token: r.data.token || r.data.access_token || '',
        user: normalizeUser(r.data.user),
        isNewUser: Boolean(r.data.is_new_user),
        accountStatus: r.data.account_status,
      })),

  logout: () => apiClient.post('/auth/logout').then((r) => r.data),

  /** Restore a session from the httpOnly refresh cookie. */
  refresh: (): Promise<LoginResponse> =>
    refreshAccessToken().then(({ token, user }) => ({
      token,
      user: normalizeUser(user as BackendUser),
    })),

  me: (): Promise<User> =>
    apiClient.get<{ user?: BackendUser } & BackendUser>('/auth/me').then((r) =>
      normalizeUser(r.data.user || (r.data as BackendUser))
    ),

  updateMe: (data: { display_name?: string }): Promise<User> =>
    apiClient.patch<{ user?: BackendUser } & BackendUser>('/auth/me', data).then((r) =>
      normalizeUser(r.data.user || (r.data as BackendUser))
    ),
};
