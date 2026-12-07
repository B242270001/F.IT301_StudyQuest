import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { authApi, pathApi } from '../services/api';

describe('TASK-03 Lab 6: real, authenticated API calls', () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('studyquest.currentUser', JSON.stringify({ id: 'U05', token: 'test-jwt' }));
  });
  afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

  it('result reads the MongoDB projection, not stale sessionStorage', async () => {
    sessionStorage.setItem('studyquest.lastAttempt', JSON.stringify({ scorePercent: 1 }));
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ scorePercent: 95, unitId: 'UN04', xpEarned: 40 }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await pathApi.getLatestAttempt('U05');
    expect(result.scorePercent).toBe(95);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/attempts/latest');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer test-jwt');
    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
    expect(sessionStorage.getItem('studyquest.lastAttempt')).not.toBeNull();
  });

  it('course overview reads a protected API, not hardcoded percentages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => [{ id: 'C01', title: 'Web', progress: 75 }],
    }));
    expect(await pathApi.getCourseOverview()).toEqual([{ id: 'C01', title: 'Web', progress: 75 }]);
    expect(fetch).toHaveBeenCalledWith('/api/path/overview', expect.objectContaining({ method: 'GET' }));
    expect(authApi.getCurrentUser().id).toBe('U05');
  });
});
