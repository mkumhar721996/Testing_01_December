import { fireEvent, render, screen } from '@testing-library/react';
import { createRun } from '../../api/runs';
import NewRunScreen from './NewRunScreen';

vi.mock('../../api/runs');

const run = { id: 2042, key: 'RUN-2042', status: 'starting', instructions: 'Check checkout', createdAt: '' };

function fill(instructions = 'Check checkout', username = 'arc', password = 's3cret') {
  fireEvent.change(screen.getByLabelText('What should we test?'), { target: { value: instructions } });
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: username } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
}

beforeEach(() => vi.mocked(createRun).mockReset());

describe('NewRunScreen', () => {
  it('asks for ARC test credentials, empty', () => {
    render(<NewRunScreen />);
    expect(screen.getByRole('group', { name: "ARC's test credentials" })).toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('starts a run with only instructions and credentials, and never shows them again', async () => {
    vi.mocked(createRun).mockResolvedValue({ kind: 'started', run });
    render(<NewRunScreen />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(await screen.findByRole('heading', { name: 'Run started' })).toBeInTheDocument();
    expect(createRun).toHaveBeenCalledWith({ instructions: 'Check checkout', username: 'arc', password: 's3cret' });
    expect(document.body).not.toHaveTextContent('s3cret');
    expect(screen.queryByDisplayValue('s3cret')).toBeNull();
    expect(screen.getByText(/Not shown/)).toBeInTheDocument();
  });

  it('opens an empty form for another run', async () => {
    vi.mocked(createRun).mockResolvedValue({ kind: 'started', run });
    render(<NewRunScreen />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start another run' }));
    expect(screen.getByLabelText('Username')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.getByLabelText('What should we test?')).toHaveValue('');
  });

  it('shows a field error and sends nothing when a field is blank', () => {
    render(<NewRunScreen />);
    fill('', 'arc', 's3cret');
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(screen.getByText('Describe what to test before starting the run.')).toBeInTheDocument();
    expect(screen.getByLabelText('What should we test?')).toHaveFocus();
    fill('Check checkout', '', '');
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(screen.getByText('Enter both the username and the password.')).toBeInTheDocument();
    expect(createRun).not.toHaveBeenCalled();
  });

  it('keeps instructions, clears credentials and creates no run when unreachable', async () => {
    vi.mocked(createRun).mockResolvedValue({ kind: 'unreachable' });
    render(<NewRunScreen />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't reach the test system.");
    expect(screen.queryByRole('heading', { name: 'Run started' })).toBeNull();
    expect(screen.getByLabelText('What should we test?')).toHaveValue('Check checkout');
    expect(screen.getByLabelText('Username')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
  });

  it('shows a generic alert when the request fails', async () => {
    vi.mocked(createRun).mockResolvedValue({ kind: 'failed' });
    render(<NewRunScreen />);
    fill();
    fireEvent.click(screen.getByRole('button', { name: 'Start run' }));
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't start the run. Try again.");
    expect(screen.getByLabelText('What should we test?')).toHaveValue('Check checkout');
  });
});
