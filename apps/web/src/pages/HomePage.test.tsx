import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomePage from './HomePage';
import { mockApi } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

describe('Home page', () => {
  it('shows links to leave, attendance, payslips and the profile', async () => {
    mockApi();
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    for (const [name, href] of [
      ['Leave', '/leave'],
      ['Attendance', '/attendance'],
      ['Payslips', '/payslips'],
      ['My profile', '/profile'],
    ]) {
      expect(screen.getByRole('link', { name: new RegExp(name) })).toHaveAttribute('href', href);
    }
    expect(await screen.findByText(/Welcome back, Priya/)).toBeInTheDocument();
  });

  it('shows no leave balances or pending requests and requests no leave data', async () => {
    const fetchMock = mockApi();
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    await screen.findByText(/Welcome back, Priya/);
    expect(screen.queryByText(/balance/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pending/i)).not.toBeInTheDocument();
    for (const call of fetchMock.mock.calls) expect(call[0]).not.toContain('leave');
  });
});
