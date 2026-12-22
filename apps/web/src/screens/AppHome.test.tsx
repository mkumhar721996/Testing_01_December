import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import AppHome from './AppHome';
import { mockApi } from '../testUtils';

describe('AppHome', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the employee view only', async () => {
    mockApi({ 'GET /api/home': { status: 200, body: { role: 'employee', view: 'employee' } } });
    render(<AppHome onSignOut={() => {}} onUnauthorized={() => {}} />);
    expect(await screen.findByText('Your week')).toBeInTheDocument();
    expect(screen.queryByText('Your team')).not.toBeInTheDocument();
  });

  it('shows the manager view only', async () => {
    mockApi({ 'GET /api/home': { status: 200, body: { role: 'manager', view: 'manager' } } });
    render(<AppHome onSignOut={() => {}} onUnauthorized={() => {}} />);
    expect(await screen.findByText('Your team')).toBeInTheDocument();
    expect(screen.queryByText('Your week')).not.toBeInTheDocument();
  });

  it('shows the ended state when the account was deactivated', async () => {
    mockApi({
      'GET /api/home': { status: 401, body: { detail: { code: 'account_deactivated' } } },
    });
    render(<AppHome onSignOut={() => {}} onUnauthorized={() => {}} />);
    expect(await screen.findByText('Your session has ended')).toBeInTheDocument();
  });
});
