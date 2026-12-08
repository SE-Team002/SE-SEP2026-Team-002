import { io, type Socket } from 'socket.io-client';
import { getAccessToken, onAccessTokenChange, refreshAccessToken } from './client';

// Socket.IO lives on the backend origin. With a relative API base (dev proxy
// or same-origin deploy) connect to the current origin.
function socketOrigin(): string | undefined {
  const api = import.meta.env.VITE_API_URL;
  return api && /^https?:\/\//.test(api) ? new URL(api).origin : undefined;
}

let socket: Socket | null = null;

/** Shared chat socket for the signed-in user, or null when signed out. */
export function getChatSocket(): Socket | null {
  if (!getAccessToken()) return null;
  if (!socket) {
    const options = {
      path: '/socket.io',
      withCredentials: true,
      // Re-read on every (re)connect so a refreshed token is used.
      auth: (cb: (data: object) => void) => cb({ token: getAccessToken() }),
    };
    const origin = socketOrigin();
    socket = origin ? io(origin, options) : io(options);

    socket.on('connect_error', async () => {
      // `active` stays true for network errors (socket.io retries itself);
      // false means the server refused the token, so refresh and retry once.
      if (!socket || socket.active) return;
      try {
        await refreshAccessToken();
        socket.connect();
      } catch {
        // Session expired; the API client handles the redirect.
      }
    });
  }
  return socket;
}

onAccessTokenChange((token) => {
  if (!token && socket) {
    socket.disconnect();
    socket = null;
  }
});
