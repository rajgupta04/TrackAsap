import { beforeEach, describe, expect, it, vi } from 'vitest';
import { interviewService } from '../services/interviewService';
import { useInterviewStore } from './interviewStore';

vi.mock('../services/interviewService', () => ({
  interviewService: { listSessions: vi.fn(), createSession: vi.fn() },
}));

describe('Interview connection recovery', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    useInterviewStore.setState(useInterviewStore.getInitialState(), true);
  });

  it('distinguishes a failed history request from an empty history and clears the warning on retry', async () => {
    interviewService.listSessions.mockRejectedValueOnce({ code: 'ERR_NETWORK' })
      .mockResolvedValueOnce({ success: true, sessions: [], total: 0, page: 1, pages: 0 });
    const { fetchSessions } = useInterviewStore.getState();
    await fetchSessions();
    expect(useInterviewStore.getState().historyError).toMatch(/Cannot reach/);
    await fetchSessions();
    expect(useInterviewStore.getState()).toMatchObject({ historyError: null, isLoading: false, sessions: [] });
  });

  it('reports an unreachable API without automatically replaying session creation', async () => {
    interviewService.createSession.mockRejectedValueOnce({ code: 'ERR_NETWORK', message: 'Network Error' });
    const result = await useInterviewStore.getState().createSession({});
    expect(result.success).toBe(false);
    expect(result.error).toMatch(/Cannot reach/);
    expect(interviewService.createSession).toHaveBeenCalledTimes(1);
    expect(useInterviewStore.getState().isLoading).toBe(false);
  });

  it('preserves the specific server message for rejected requests', async () => {
    interviewService.createSession.mockRejectedValueOnce({ response: { data: { message: 'Invalid mode' } } });
    expect(await useInterviewStore.getState().createSession({})).toEqual({ success: false, error: 'Invalid mode' });
  });
});
