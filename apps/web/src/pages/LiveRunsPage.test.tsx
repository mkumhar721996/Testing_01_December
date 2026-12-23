import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listRuns } from '../api/runs';
import { makeSummary } from '../test-fixtures';
import LiveRunsPage from './LiveRunsPage';

vi.mock('../api/runs', async (orig) => ({
  ...(await orig<typeof import('../api/runs')>()),
  listRuns: vi.fn(),
}));

const listRunsMock = vi.mocked(listRuns);
beforeEach(() => vi.resetAllMocks());

type Ending = 'failed' | 'stopped_partway' | 'stopped_by_user' | 'finished';
const ended = (id: number, status: Ending) =>
  makeSummary({ id, key: `RUN-${id}`, status, ended_at: new Date().toISOString() });

describe('LiveRunsPage', () => {
  it('shows a loading state until the runs arrive', () => {
    listRunsMock.mockReturnValue(new Promise(() => {}));
    render(<LiveRunsPage />);
    expect(screen.getByRole('status', { name: 'Loading live runs' })).toBeInTheDocument();
  });

  it('removes the loading state once the runs arrive', async () => {
    listRunsMock.mockResolvedValue({ in_progress: [makeSummary()], recently_ended: [] });
    render(<LiveRunsPage />);
    await screen.findByText('1 run in progress');
    expect(screen.queryByRole('status', { name: 'Loading live runs' })).toBeNull();
  });

  it('shows both runs in progress', async () => {
    listRunsMock.mockResolvedValue({
      in_progress: [
        makeSummary(),
        makeSummary({ id: 2042, key: 'RUN-2042', name: 'Account settings', done: 5, total: 18 }),
      ],
      recently_ended: [],
    });
    render(<LiveRunsPage />);
    expect(await screen.findByText('2 runs in progress')).toBeInTheDocument();
    const table = within(screen.getByRole('table', { name: 'In progress' }));
    expect(table.getAllByText('In progress')).toHaveLength(2);
    expect(screen.getAllByRole('progressbar')).toHaveLength(2);
    expect(screen.getByRole('link', { name: /RUN-2042/ })).toHaveAttribute('href', '#/runs/2042');
  });

  it('shows the empty state with no runs in progress', async () => {
    listRunsMock.mockResolvedValue({ in_progress: [], recently_ended: [] });
    render(<LiveRunsPage />);
    expect(await screen.findByText('No runs in progress')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a run' })).toHaveAttribute('href', '#/runs/new');
  });

  it('shows an error with Try again that reloads', async () => {
    listRunsMock.mockRejectedValueOnce(new Error('down'));
    listRunsMock.mockResolvedValue({ in_progress: [makeSummary()], recently_ended: [] });
    render(<LiveRunsPage />);
    expect(await screen.findByText("We couldn't load the live runs.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 run in progress')).toBeInTheDocument();
  });

  it('labels each recently ended run with how it ended', async () => {
    listRunsMock.mockResolvedValue({
      in_progress: [],
      recently_ended: [
        ended(1, 'failed'),
        ended(2, 'stopped_partway'),
        ended(3, 'stopped_by_user'),
        ended(4, 'finished'),
      ],
    });
    render(<LiveRunsPage />);
    const table = within(await screen.findByRole('table', { name: 'Recently ended' }));
    for (const label of ['Failed', 'Stopped partway', 'Stopped by the user', 'Finished']) {
      expect(table.getByText(label)).toBeInTheDocument();
    }
  });
});
