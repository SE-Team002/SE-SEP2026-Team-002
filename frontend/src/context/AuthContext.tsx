import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import type { User, AuthState } from '@/types';
import { authApi, type GoogleLoginResponse } from '@/api/auth';

type DemoRole = 'student' | 'mentor' | 'admin';

const DEMO_CREDENTIALS: Record<DemoRole, { email: string; password: string }> = {
  student: { email: 'student2@mentorlink.local', password: 'DemoPass123' },
  mentor: { email: 'mentor2@mentorlink.local', password: 'DemoPass123' },
  admin: { email: 'admin@mentorlink.local', password: 'DemoPass123' },
};

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  loginDemo: (role: DemoRole) => Promise<void>;
  loginWithGoogle: (idToken: string, role?: 'student' | 'mentor') => Promise<GoogleLoginResponse>;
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

  useEffect(() => {
    const token = localStorage.getItem('mentorlink_token');
    if (!token) {
      dispatch({ type: 'CLEAR_AUTH' });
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

  const storeSession = useCallback(({ token, user }: { token: string; user: User }) => {
    localStorage.setItem('mentorlink_token', token);
    localStorage.setItem('mentorlink_user', JSON.stringify(user));
    dispatch({ type: 'SET_AUTH', payload: { user, token } });
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem('mentorlink_token');
    localStorage.removeItem('mentorlink_user');
    dispatch({ type: 'CLEAR_AUTH' });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const session = await authApi.login({ email, password });
      storeSession(session);
    } catch (err) {
      clearSession();
      throw err;
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [clearSession, storeSession]);

  const loginDemo = useCallback(async (role: DemoRole) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const session = await authApi.login(DEMO_CREDENTIALS[role]);
      storeSession(session);
    } catch (err) {
      clearSession();
      throw err;
    } finally {
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  }, [clearSession, storeSession]);

  const loginWithGoogle = useCallback(
    async (idToken: string, role?: 'student' | 'mentor') => {
      dispatch({ type: 'SET_LOADING', payload: true });
      try {
        const session = await authApi.google(idToken, role);
        storeSession(session);
        return session;
      } catch (err) {
        clearSession();
        throw err;
      } finally {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    },
    [clearSession, storeSession],
  );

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
    <AuthContext.Provider value={{ ...state, login, loginDemo, loginWithGoogle, logout, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
