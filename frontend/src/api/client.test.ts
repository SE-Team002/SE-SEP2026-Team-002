import axios, { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, getAccessToken, onSessionExpired, setAccessToken } from './client';

function respond(config: InternalAxiosRequestConfig, status: number, data: unknown) {
  const response = { data, status, statusText: String(status), headers: {}, config };
  if (status >= 400) {
    return Promise.reject(new AxiosError('fail', String(status), config, null, response));
  }
  return Promise.resolve(response);
}

describe('apiClient auth handling', () => {
  const originalAdapter = apiClient.defaults.adapter;
  let seenAuth: (string | undefined)[];

  beforeEach(() => {
    seenAuth = [];
    setAccessToken('expired-token');
    // The protected endpoint accepts only the refreshed token.
    apiClient.defaults.adapter = ((config) => {
      const auth = config.headers?.Authorization as string | undefined;
      seenAuth.push(auth);
      return auth === 'Bearer fresh-token'
        ? respond(config, 200, { ok: true })
        : respond(config, 401, { message: 'expired' });
    }) as AxiosAdapter;
  });

  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
    onSessionExpired(null);
    setAccessToken(null);
    vi.restoreAllMocks();
  });

  it('attaches the in-memory token, refreshes once on 401 and retries', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access_token: 'fresh-token', user: { id: 'u1' } },
    });

    const res = await apiClient.get('/students/me/profile');

    expect(res.data).toEqual({ ok: true });
    expect(seenAuth).toEqual(['Bearer expired-token', 'Bearer fresh-token']);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toMatch(/\/auth\/refresh$/);
    expect(getAccessToken()).toBe('fresh-token');
  });

  it('shares one refresh request between parallel 401s', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({
      data: { access_token: 'fresh-token', user: { id: 'u1' } },
    });

    await Promise.all([apiClient.get('/a'), apiClient.get('/b'), apiClient.get('/c')]);

    expect(post).toHaveBeenCalledTimes(1);
  });

  it('clears the token and reports expiry when refresh fails', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('refresh denied'));
    const expired = vi.fn();
    onSessionExpired(expired);

    await expect(apiClient.get('/students/me/profile')).rejects.toBeInstanceOf(AxiosError);

    expect(expired).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });

  it('does not try to refresh failed login attempts', async () => {
    const post = vi.spyOn(axios, 'post');

    await expect(apiClient.post('/auth/login', {})).rejects.toBeInstanceOf(AxiosError);

    expect(post).not.toHaveBeenCalled();
  });
});
