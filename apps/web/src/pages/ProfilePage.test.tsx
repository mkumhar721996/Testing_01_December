import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import ProfilePage from './ProfilePage';
import { mockApi } from '../testUtils';

afterEach(() => vi.unstubAllGlobals());

function renderPage() {
  return render(
    <MemoryRouter>
      <ProfilePage />
    </MemoryRouter>,
  );
}

describe('My profile page', () => {
  it('shows a loading state, then the own profile fields', async () => {
    mockApi();
    const { container } = renderPage();
    expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(await screen.findByLabelText('Work email')).toHaveValue('priya.raman@northwind.example');
    expect(screen.getByLabelText(/Phone number/)).toHaveValue('+44 7700 900412');
  });

  it('shows a load error with a way to retry', async () => {
    mockApi({ loadFails: true });
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText(/We couldn't load your profile/)).toBeInTheDocument();
    mockApi();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Name')).toHaveValue('Priya Raman');
  });

  it('shows the HR-managed fields read-only', async () => {
    mockApi();
    renderPage();
    await screen.findByLabelText('Name');
    for (const label of [
      'Name',
      'Work email',
      'Department',
      'Job title',
      'Manager',
      'Start date',
      'Status',
      'Date of birth',
    ]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('readonly');
    }
  });

  it.each([
    ['Phone number', '+44 7700 900518'],
    ['Home address', '1 New Rd'],
    ['Emergency contact', 'Sam, friend, 07700 900111'],
  ])('saves a valid change to %s with no field error', async (label, value) => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    const input = await screen.findByLabelText(new RegExp(label));
    await user.clear(input);
    await user.type(input, value);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Changes saved\./)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('rejects a malformed phone next to the field', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    const phone = await screen.findByLabelText(/Phone number/);
    await user.clear(phone);
    await user.type(phone, '07700 abc 412');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/Fix the phone number below, then save again/);
    expect(phone).toHaveAccessibleDescription(/Enter a valid phone number/);
    expect(phone).toHaveAttribute('aria-invalid', 'true');
    expect(phone).toHaveFocus();
  });

  it('rejects an empty phone, then saves once corrected and clears the error', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    const phone = await screen.findByLabelText(/Phone number/);
    await user.clear(phone);
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Enter a phone number/)).toBeInTheDocument();
    await user.type(phone, '+44 7700 900518');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Changes saved\./)).toBeInTheDocument();
    expect(screen.queryByText(/Enter a phone number/)).not.toBeInTheDocument();
  });

  it('shows the saved value when the profile is reopened', async () => {
    mockApi();
    const user = userEvent.setup();
    const first = renderPage();
    const phone = await screen.findByLabelText(/Phone number/);
    await user.clear(phone);
    await user.type(phone, '+44 7700 900518');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText(/Changes saved\./);
    first.unmount();
    renderPage();
    expect(await screen.findByLabelText(/Phone number/)).toHaveValue('+44 7700 900518');
  });

  it('shows a save failure when the request cannot be made', async () => {
    const fetchMock = mockApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText(/Phone number/);
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/We couldn't save your changes/)).toBeInTheDocument();
  });

  it('asks for the current password when change password is chosen', async () => {
    mockApi();
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText('Name');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByLabelText('Current password')).toHaveAttribute('type', 'password');
  });

  async function openPasswordForm(current: string, next: string, confirm = next) {
    const user = userEvent.setup();
    renderPage();
    await screen.findByLabelText('Name');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await user.type(screen.getByLabelText('Current password'), current);
    await user.type(screen.getByLabelText('New password'), next);
    await user.type(screen.getByLabelText('Confirm new password'), confirm);
    await user.click(screen.getByRole('button', { name: 'Change password' }));
  }

  it('changes the password with the correct current password', async () => {
    mockApi();
    await openPasswordForm('Old-password-123', 'NewPassword-456');
    expect(await screen.findByText(/Password changed\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change password again' })).toBeInTheDocument();
  });

  it('shows a wrong current password next to the field', async () => {
    mockApi();
    await openPasswordForm('wrong', 'NewPassword-456');
    await screen.findByText(/Current password is incorrect/);
    expect(screen.getByLabelText('Current password')).toHaveAccessibleDescription(
      /Current password is incorrect/,
    );
    expect(screen.queryByText(/Password changed\./)).not.toBeInTheDocument();
  });

  it('catches a confirm mismatch before any request', async () => {
    const fetchMock = mockApi();
    await openPasswordForm('Old-password-123', 'NewPassword-456', 'Different-789');
    expect(await screen.findByText(/do not match/i)).toBeInTheDocument();
    expect(fetchMock.mock.calls.some((c) => c[0].endsWith('/me/password'))).toBe(false);
  });
});
