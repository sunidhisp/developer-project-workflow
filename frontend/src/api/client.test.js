import MockAdapter from 'axios-mock-adapter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStorage } from '../utils/tokenStorage';
import { api, setAuthHandlers } from './client';

describe('API client token refresh', () => {
  let mock;
  beforeEach(() => {
    mock = new MockAdapter(api);
    tokenStorage.setTokens({ accessToken: 'old-access', refreshToken: 'refresh-1' });
  });
  afterEach(() => mock.restore());

  it('refreshes once for concurrent 401s and retries every request', async () => {
    let refreshCalls = 0;
    mock.onPost('/auth/refresh').reply(() => {
      refreshCalls += 1;
      return [200, { accessToken: 'new-access', refreshToken: 'refresh-2' }];
    });
    mock.onGet(/\/data\/\d/).reply((config) =>
      config.headers.Authorization === 'Bearer new-access' ? [200, { ok: true }] : [401, {}]);

    const results = await Promise.all([api.get('/data/1'), api.get('/data/2'), api.get('/data/3')]);
    expect(results.every((r) => r.data.ok)).toBe(true);
    expect(refreshCalls).toBe(1);
    expect(tokenStorage.getRefreshToken()).toBe('refresh-2');
  });

  it('logs out when the refresh itself fails', async () => {
    const onFailure = vi.fn();
    setAuthHandlers({ onFailure });
    mock.onPost('/auth/refresh').reply(401, {});
    mock.onGet('/secret').reply(401, {});

    await expect(api.get('/secret')).rejects.toBeTruthy();
    expect(onFailure).toHaveBeenCalledTimes(1);
    expect(tokenStorage.getAccessToken()).toBeFalsy();
  });

  it('never sends the access token to auth endpoints', async () => {
    mock.onPost('/auth/login').reply((config) => [200, { sawAuth: !!config.headers.Authorization }]);
    const res = await api.post('/auth/login', {});
    expect(res.data.sawAuth).toBe(false);
  });
});
