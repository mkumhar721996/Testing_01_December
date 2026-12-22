import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { mockApi } from './testUtils';

afterEach(() => vi.unstubAllGlobals());

describe('routing', () => {
  it.each([
    ['Leave', /Leave/],
    ['Attendance', /Attendance/],
    ['Payslips', /Payslips/],
    ['My profile', /My profile/],
  ])('opens the %s screen from its home link', async (title, linkName) => {
    mockApi();
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );
    const home = screen.getByRole('navigation', { name: 'Self-service' });
    await user.click(within(home).getByRole('link', { name: linkName }));
    expect(await screen.findByRole('heading', { level: 2, name: title })).toBeInTheDocument();
  });

  it('has a single level-one heading in the shell', () => {
    mockApi();
    render(
      <MemoryRouter>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });
});
