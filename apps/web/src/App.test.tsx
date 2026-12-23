import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import App from './App';

vi.mock('./api/runs', async (orig) => ({
  ...(await orig<typeof import('./api/runs')>()),
  listRuns: vi.fn().mockResolvedValue({ in_progress: [], recently_ended: [] }),
}));

describe('App', () => {
  it('renders the Live runs screen', async () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Live runs' })).toBeInTheDocument();
    expect(await screen.findByText('No runs in progress')).toBeInTheDocument();
  });
});
