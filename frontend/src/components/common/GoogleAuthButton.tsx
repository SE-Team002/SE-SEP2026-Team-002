import { useEffect, useRef, useState } from 'react';
import { apiClient } from '@/api/client';
import { useTheme } from '@/context/ThemeContext';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleConfigResponse {
  success: boolean;
  enabled: boolean;
  client_id?: string | null;
  allowed_domain?: string | null;
}

interface GoogleIdentity {
  accounts: {
    id: {
      initialize: (options: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
        ux_mode: 'popup' | 'redirect';
      }) => void;
      renderButton: (
        parent: HTMLElement,
        options: {
          theme: 'outline' | 'filled_black';
          size: 'large';
          shape: 'pill';
          text: 'signin_with' | 'signup_with';
          width: number;
        },
      ) => void;
      cancel?: () => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let googleScriptPromise: Promise<void> | null = null;

function loadGoogleIdentityServices(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();

  if (!googleScriptPromise) {
    googleScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>('script[data-google-identity]');
      const script = existing ?? document.createElement('script');

      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.dataset.googleIdentity = 'true';

      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Google Identity Services failed to load.'));

      if (!existing) document.head.appendChild(script);
    });
  }

  return googleScriptPromise;
}

interface GoogleAuthButtonProps {
  mode: 'signin' | 'signup';
  onCredential: (idToken: string) => void;
  disabled?: boolean;
}

export default function GoogleAuthButton({ mode, onCredential, disabled = false }: GoogleAuthButtonProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onCredential);
  const { isDark } = useTheme();
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading');
  const [message, setMessage] = useState('Loading Google sign-in...');

  callbackRef.current = onCredential;

  useEffect(() => {
    let cancelled = false;

    async function setup() {
      try {
        const response = await apiClient.get<GoogleConfigResponse>('/auth/google/config');

        if (!response.data.enabled || !response.data.client_id) {
          setStatus('unavailable');
          setMessage('Google sign-in is not configured on the server yet.');
          return;
        }

        await loadGoogleIdentityServices();

        if (cancelled || !containerRef.current || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: response.data.client_id,
          callback: (credentialResponse) => {
            if (credentialResponse.credential) callbackRef.current(credentialResponse.credential);
          },
          ux_mode: 'popup',
        });

        containerRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(containerRef.current, {
          theme: isDark ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text: mode === 'signup' ? 'signup_with' : 'signin_with',
          width: 280,
        });
        setStatus('ready');
      } catch {
        setStatus('error');
        setMessage('Google sign-in could not be loaded.');
      }
    }

    setup();

    return () => {
      cancelled = true;
      window.google?.accounts?.id?.cancel?.();
    };
  }, [isDark, mode]);

  return (
    <div className="w-full flex flex-col items-center gap-2">
      <div
        ref={containerRef}
        // Google renders the button in an iframe. If the page's dark
        // color-scheme differs from the iframe's, the browser paints the
        // iframe with an opaque white backdrop; matching it keeps it transparent.
        style={{ colorScheme: 'light' }}
        className={`w-full flex justify-center ${status === 'ready' && !disabled ? '' : 'hidden'}`}
      />

      {status !== 'ready' && (
        <button
          type="button"
          disabled
          className="w-full py-3 px-4 rounded-xl hazy-control text-xs font-semibold hazy-subtitle cursor-not-allowed"
        >
          {message}
        </button>
      )}

      {disabled && status === 'ready' && (
        <p className="text-xs text-emerald-600 dark:text-emerald-400">Authenticating...</p>
      )}
    </div>
  );
}
