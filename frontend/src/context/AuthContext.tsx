import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import type { User, AuthState, UserRole } from '@/types';
import { authApi } from '@/api/auth';

export const DEMO_USERS: Record<'student' | 'mentor' | 'admin', User> = {
  student: {
    id: 'student-1',
    name: 'Aman Sagar',
    email: '23f1001623@ds.study.iitm.ac.in',
    role: 'student',
    createdAt: '2026-09-01',
  },
  mentor: {
    id: 'mentor-1',
    name: 'Rahul Verma',
    email: 'mentor@mentorlink.local',
    role: 'mentor',
    createdAt: '2026-08-15',
  },
  admin: {
    id: 'admin-1',
    name: 'Platform Admin',
    email: 'admin@mentorlink.local',
    role: 'admin',
    createdAt: '2026-08-01',
  },
};

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  loginDemo: (role: 'student' | 'mentor' | 'admin') => Promise<void>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type AuthAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_AUTH'; payload: { user: User; token: string } }
  | { type: 'CLEAR_AUTH' };

function authReducer(state: AuthState, action: AuthAction): AuthState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload };
    case 'SET_AUTH':
      return {
        user: action.payload.user,
        token: action.payload.token,
        isAuthenticated: true,
        isLoading: false,
      };
    case 'CLEAR_AUTH':
      return { user: null, token: null, isAuthenticated: false, isLoading: false };
    default:
      return state;
  }
}

const savedToken = localStorage.getItem('mentorlink_token');
const savedUserJson = localStorage.getItem('mentorlink_user');
let savedUser: User | null = null;
try {
  if (savedUserJson) savedUser = JSON.parse(savedUserJson);
} catch {
  savedUser = null;
}

const initialState: AuthState = {
  user: savedUser,
  token: savedToken,
  isAuthenticated: Boolean(savedToken && savedUser),
  isLoading: false,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  // On mount, if real token exists, verify with backend
  useEffect(() => {
    const token = localStorage.getItem('mentorlink_token');
    if (!token) {
      dispatch({ type: 'CLEAR_AUTH' });
      return;
    }

    if (token.startsWith('demo-token-')) {
      const demoRole = token.replace('demo-token-', '') as 'student' | 'mentor' | 'admin';
      const user = DEMO_USERS[demoRole] || savedUser;
      if (user) {
        dispatch({ type: 'SET_AUTH', payload: { user, token } });
      }
      return;
    }

    authApi
      .me()
      .then((user) => {
        localStorage.setItem('mentorlink_user', JSON.stringify(user));
        dispatch({ type: 'SET_AUTH', payload: { user, token } });
      })
      .catch(() => {
        localStorage.removeItem('mentorlink_token');
        localStorage.removeItem('mentorlink_user');
        dispatch({ type: 'CLEAR_AUTH' });
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const { token, user } = await authApi.login({ email, password });
      localStorage.setItem('mentorlink_token', token);
      localStorage.setItem('mentorlink_user', JSON.stringify(user));
      dispatch({ type: 'SET_AUTH', payload: { user, token } });
    } catch (err) {
      // Fallback for offline development
      const lower = email.toLowerCase();
      if (lower.includes('mentor') || lower.includes('alumni')) {
        await loginDemo('mentor');
        return;
      } else if (lower.includes('admin')) {
        await loginDemo('admin');
        return;
      } else if (lower.includes('student') || lower.includes('ds.study') || lower.includes('es.study') || lower.includes('iitm')) {
        await loginDemo('student');
        return;
      }
      throw err;
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  const loginDemo = useCallback(async (role: 'student' | 'mentor' | 'admin') => {
    dispatch({ type: 'SET_LOADING', payload: true });
    const demoUser = DEMO_USERS[role];

    try {
      // Try to log in with real credentials against the backend first
      const { token, user } = await authApi.login({
        email: demoUser.email,
        password: 'DemoPass123',
      });
      localStorage.setItem('mentorlink_token', token);
      localStorage.setItem('mentorlink_user', JSON.stringify(user));
      dispatch({ type: 'SET_AUTH', payload: { user, token } });
    } catch {
      // If backend is offline or account not seeded yet, fallback cleanly
      const token = `demo-token-${role}`;
      localStorage.setItem('mentorlink_token', token);
      localStorage.setItem('mentorlink_user', JSON.stringify(demoUser));
      dispatch({ type: 'SET_AUTH', payload: { user: demoUser, token } });
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    localStorage.removeItem('mentorlink_token');
    localStorage.removeItem('mentorlink_user');
    dispatch({ type: 'CLEAR_AUTH' });
    window.location.href = '/login';
  }, []);

  const setUser = useCallback((user: User) => {
    dispatch({ type: 'SET_AUTH', payload: { user, token: state.token! } });
  }, [state.token]);

  return (
    <AuthContext.Provider value={{ ...state, login, loginDemo, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
