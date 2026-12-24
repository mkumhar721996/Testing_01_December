import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import HrDashboardPage from './HrDashboardPage';

const body = {
  headcount: { total: 3, by_department: [{ department: 'Maths', count: 2 }] },
  leave: { on_leave_today: 1, pending_requests: 2 },
  open_tasks: [{ id: 1, title: 'Renew contract', due_date: '2026-12-31' }],
};

function mockFetch(status: number, payload: unknown = {}) {
  const fetchMock = vi.fn().mockResolvedValue(
    new Response(JSON.stringify(payload), { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('HrDashboardPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the headcount, leave and open HR tasks sections', async () => {
    const fetchMock = mockFetch(200, body);
    render(<HrDashboardPage />);
    expect(await screen.findByRole('heading', { name: 'Headcount' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Leave' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Open HR tasks' })).toBeInTheDocument();
    expect(screen.getByText('Renew contract')).toBeInTheDocument();
    expect(screen.getByText('Maths')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/hr/dashboard');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no open tasks', async () => {
    mockFetch(200, { ...body, open_tasks: [] });
    render(<HrDashboardPage />);
    expect(await screen.findByText(/no open hr tasks/i)).toBeInTheDocument();
  });

  it.each([401, 403])('shows no dashboard when the API answers %i', async (status) => {
    mockFetch(status);
    render(<HrDashboardPage />);
    expect(await screen.findByText(/not available/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Headcount' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Leave' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Open HR tasks' })).not.toBeInTheDocument();
  });

  it('shows an alert on any other failure', async () => {
    mockFetch(500);
    render(<HrDashboardPage />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
