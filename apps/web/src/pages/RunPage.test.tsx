import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getRun, stopRun } from '../api/runs';
import { endedDetail, makeDetail } from '../test-fixtures';
import RunPage from './RunPage';

vi.mock('../api/runs', async (orig) => ({
  ...(await orig<typeof import('../api/runs')>()),
  getRun: vi.fn(),
  stopRun: vi.fn(),
}));

const getRunMock = vi.mocked(getRun);
const stopRunMock = vi.mocked(stopRun);

beforeEach(() => vi.resetAllMocks());
afterEach(() => vi.useRealTimers());

describe('RunPage', () => {
  it('shows a loading state until the run arrives', () => {
    getRunMock.mockReturnValue(new Promise(() => {}));
    render(<RunPage id={2041} />);
    expect(screen.getByRole('status', { name: 'Loading run' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stop run' })).toBeNull();
  });

  it('removes the loading state once the run arrives', async () => {
    getRunMock.mockResolvedValue(makeDetail());
    render(<RunPage id={2041} />);
    await screen.findByText('12 of 31 tests done');
    expect(screen.queryByRole('status', { name: 'Loading run' })).toBeNull();
  });

  it('keeps updating progress while the run is running', async () => {
    vi.useFakeTimers();
    getRunMock
      .mockResolvedValueOnce(makeDetail({ done: 12 }))
      .mockResolvedValue(makeDetail({ done: 13 }));
    render(<RunPage id={2041} />);
    await act(async () => {});
    expect(screen.getByText('12 of 31 tests done')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByText('13 of 31 tests done')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Run progress' })).toHaveAttribute(
      'aria-valuenow',
      '13',
    );
  });

  it('stops polling once the run has ended', async () => {
    vi.useFakeTimers();
    getRunMock.mockResolvedValue(endedDetail('finished'));
    render(<RunPage id={2041} />);
    await act(async () => {});
    await act(() => vi.advanceTimersByTimeAsync(9000));
    expect(getRunMock).toHaveBeenCalledTimes(1);
  });

  it('keeps the last data and warns when a refresh fails', async () => {
    vi.useFakeTimers();
    getRunMock.mockResolvedValueOnce(makeDetail()).mockRejectedValue(new ApiError(500, 'boom'));
    render(<RunPage id={2041} />);
    await act(async () => {});
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByText('12 of 31 tests done')).toBeInTheDocument();
    expect(screen.getByText(/couldn't refresh/i)).toBeInTheDocument();
  });

  it('shows an error with Try again when the run cannot be loaded', async () => {
    getRunMock.mockRejectedValueOnce(new ApiError(404, 'Run not found'));
    getRunMock.mockResolvedValue(makeDetail());
    render(<RunPage id={2041} />);
    expect(await screen.findByText("We couldn't load this run.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('12 of 31 tests done')).toBeInTheDocument();
  });

  it('stops the run after confirmation', async () => {
    getRunMock.mockResolvedValueOnce(makeDetail());
    getRunMock.mockResolvedValue(endedDetail('stopped_by_user'));
    stopRunMock.mockResolvedValue(endedDetail('stopped_by_user'));
    render(<RunPage id={2041} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop run' }));
    const dialog = screen.getByRole('dialog', { name: 'Stop run RUN-2041?' });
    expect(dialog).toBeInTheDocument();
    expect(stopRunMock).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Stop run' }));
    expect(stopRunMock).toHaveBeenCalledWith(2041);
    expect(await screen.findByText('Stopped by the user')).toBeInTheDocument();
    expect(screen.getByText('Run RUN-2041 stopped')).toBeInTheDocument();
  });

  it('does not stop when the user keeps it running', async () => {
    getRunMock.mockResolvedValue(makeDetail());
    render(<RunPage id={2041} />);
    const stop = await screen.findByRole('button', { name: 'Stop run' });
    fireEvent.click(stop);
    fireEvent.click(screen.getByRole('button', { name: 'Keep running' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stopRunMock).not.toHaveBeenCalled();
    expect(stop).toHaveFocus();
    fireEvent.click(stop);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(stopRunMock).not.toHaveBeenCalled();
  });

  it('shows an error in the dialog when stopping fails', async () => {
    getRunMock.mockResolvedValue(makeDetail());
    stopRunMock.mockRejectedValue(new Error('network'));
    render(<RunPage id={2041} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop run' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop run' }));
    expect(await screen.findByText("We couldn't stop this run. Try again.")).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closes the dialog and shows the ended state on a 409', async () => {
    getRunMock.mockResolvedValueOnce(makeDetail());
    getRunMock.mockResolvedValue(endedDetail('finished'));
    stopRunMock.mockRejectedValue(new ApiError(409, 'Run is not in progress'));
    render(<RunPage id={2041} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop run' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop run' }));
    expect(await screen.findByText('The run finished.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it.each([
    ['failed', 'Failed', 'The run hit an error and ended.'],
    ['stopped_partway', 'Stopped partway', 'The system halted this run partway.'],
    ['stopped_by_user', 'Stopped by the user', 'Priya Raman stopped this run.'],
    ['finished', 'Finished', 'The run finished.'],
  ] as const)('shows the %s ending', async (status, badge, sentence) => {
    getRunMock.mockResolvedValue(endedDetail(status));
    render(<RunPage id={2041} />);
    expect(await screen.findByText(badge)).toBeInTheDocument();
    expect(screen.getByText(sentence)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Stop run' })).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('link', { name: 'View results' })).toBeInTheDocument();
  });

  it('falls back to a generic sentence when nobody is recorded as stopping the run', async () => {
    getRunMock.mockResolvedValue({ ...endedDetail('stopped_by_user'), stopped_by: null });
    render(<RunPage id={2041} />);
    expect(await screen.findByText('A team member stopped this run.')).toBeInTheDocument();
  });
});
