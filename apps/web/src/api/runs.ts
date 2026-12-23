export type RunStatus = 'running' | 'failed' | 'stopped_partway' | 'stopped_by_user' | 'finished';
export type TestState = 'waiting' | 'running' | 'passed' | 'failed';

export interface RunSummary {
  id: number;
  key: string;
  name: string;
  started_by: string;
  started_at: string;
  ended_at: string | null;
  status: RunStatus;
  done: number;
  total: number;
}

export interface RunTest {
  id: number;
  position: number;
  name: string;
  state: TestState;
}

export interface RunDetail extends RunSummary {
  stopped_by: string | null;
  error_summary: string | null;
  current_test: string | null;
  tests: RunTest[];
}

export interface RunsList {
  in_progress: RunSummary[];
  recently_ended: RunSummary[];
}

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { detail?: string };
    throw new ApiError(response.status, body.detail ?? response.statusText);
  }
  return (await response.json()) as T;
}

export const listRuns = (): Promise<RunsList> => request('/api/runs');
export const getRun = (id: number): Promise<RunDetail> => request(`/api/runs/${id}`);
export const stopRun = (id: number): Promise<RunDetail> =>
  request(`/api/runs/${id}/stop`, { method: 'POST' });
