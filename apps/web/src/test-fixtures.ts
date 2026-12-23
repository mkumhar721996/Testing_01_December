import type { RunDetail, RunStatus, RunSummary } from './api/runs';

export function makeSummary(overrides: Partial<RunSummary> = {}): RunSummary {
  return {
    id: 2041,
    key: 'RUN-2041',
    name: 'Checkout flow after pricing change',
    started_by: 'Priya Raman',
    started_at: new Date(Date.now() - 4 * 60_000).toISOString(),
    ended_at: null,
    status: 'running',
    done: 12,
    total: 31,
    ...overrides,
  };
}

export function makeDetail(overrides: Partial<RunDetail> = {}): RunDetail {
  return {
    ...makeSummary(),
    stopped_by: null,
    error_summary: null,
    current_test: 'Pay with test card',
    tests: [
      { id: 1, position: 0, name: 'Add item to cart', state: 'passed' },
      { id: 2, position: 1, name: 'Apply discount code', state: 'passed' },
      { id: 3, position: 2, name: 'Pay with test card', state: 'running' },
      { id: 4, position: 3, name: 'Reorder from history', state: 'waiting' },
    ],
    ...overrides,
  };
}

export function endedDetail(status: Exclude<RunStatus, 'running'>): RunDetail {
  return makeDetail({
    status,
    ended_at: new Date().toISOString(),
    stopped_by: status === 'stopped_by_user' ? 'Priya Raman' : null,
    current_test: null,
  });
}
