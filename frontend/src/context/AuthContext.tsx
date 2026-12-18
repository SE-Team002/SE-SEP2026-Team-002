import React, { createContext, useContext, useReducer, useEffect, useCallback } from 'react';
import type { User, AuthState } from '@/types';
import { authApi, type GoogleLoginResponse } from '@/api/auth';
import { onAccessTokenChange, onSessionExpired, setAccessToken } from '@/api/client';

type DemoRole = 'student' | 'mentor' | 'admin';

const DEMO_CREDENTIALS: Record<DemoRole, { email: string; password: string }> = {
  student: { email: 'karan.malhotra@mentorlink.local', password: 'DemoPass123' },
  mentor: { email: 'ishaan.gupta@mentorlink.local', password: 'DemoPass123' },
  admin: { email: 'admin@mentorlink.local', password: 'DemoPass123' },
};

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<User>;
  loginDemo: (role: DemoRole) => Promise<void>;
  loginWithGoogle: (idToken: string, role?: 'student' | 'mentor') => Promise<GoogleLoginResponse>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

type AuthAction =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'SET_AUTH'; payload: { user: User; token: string } }
  | { type: 'SET_TOKEN'; payload: string }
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
    case 'SET_TOKEN':
      return state.user ? { ...state, token: action.payload } : state;
    case 'CLEAR_AUTH':
      return { user: null, token: null, isAuthenticated: false, isLoading: false };
    default:
      return state;
  }
}

// Tokens used to live in localStorage; remove any left over from older builds.
try {
  localStorage.removeItem('mentorlink_token');
  localStorage.removeItem('mentorlink_user');
} catch {
  // storage unavailable
}

// Not a secret: only remembers that this browser signed in, so signed-out
// visitors skip the refresh call (which would fail with a 401 every page load).
const SESSION_HINT_KEY = 'mentorlink_signed_in';

function setSessionHint(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SESSION_HINT_KEY, '1');
    else localStorage.removeItem(SESSION_HINT_KEY);
  } catch {
    // storage unavailable
  }
}

function hasSessionHint(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT_KEY) === '1';
  } catch {
    return true; // cannot tell, so try the refresh cookie
  }
}

// Start in a loading state: the session is restored from the refresh cookie.
const initialState: AuthState = {
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  const clearSession = useCallback(() => {
    setSessionHint(false);
    setAccessToken(null);
    dispatch({ type: 'CLEAR_AUTH' });
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!hasSessionHint()) {
      clearSession();
      return;
    }
    authApi
      .refresh()
      .then(({ token, user }) => {
        if (!cancelled) dispatch({ type: 'SET_AUTH', payload: { user, token } });
      })
      .catch(() => {
        if (!cancelled) clearSession();
      });
    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  // Keep context in sync when the API client silently refreshes the token,
  // and drop the session when a refresh finally fails.
  useEffect(() => {
    const unsubscribe = onAccessTokenChange((token) => {
      if (token) dispatch({ type: 'SET_TOKEN', payload: token });
    });
    onSessionExpired(() => {
      setSessionHint(false);
      dispatch({ type: 'CLEAR_AUTH' });
      const path = window.location.pathname;
      if (!['/login', '/register', '/onboarding'].includes(path)) {
        window.location.href = '/login';
      }
    });
    return () => {
      unsubscribe();
      onSessionExpired(null);
    };
  }, []);

  const storeSession = useCallback(({ token, user }: { token: string; user: User }) => {
    setSessionHint(true);
    setAccessToken(token);
    dispatch({ type: 'SET_AUTH', payload: { user, token } });
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const session = await authApi.login({ email, password });
      storeSession(session);
      return session.user;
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
    clearSession();
    window.location.href = '/login';
  }, [clearSession]);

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

export function useOptionalAuth() {
  return useContext(AuthContext);
}
