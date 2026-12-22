import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import SetNewPassword from './SetNewPassword';
import { mockApi, press, typeInto } from '../testUtils';

const check = 'GET /api/auth/password-reset/tok';
const confirm = 'POST /api/auth/password-reset/confirm';

async function fill(password: string, again = password) {
  await screen.findByLabelText('New password');
  typeInto('New password', password);
  typeInto('Confirm new password', again);
  press('Save new password');
}

function renderScreen() {
  render(<SetNewPassword token="tok" onSignIn={() => {}} onRequestNew={() => {}} />);
}

describe('SetNewPassword', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('saves a valid password', async () => {
    mockApi({ [check]: { status: 204 }, [confirm]: { status: 204 } });
    renderScreen();
    await fill('sunrise8');
    expect(await screen.findByText(/Your new password is saved/)).toBeInTheDocument();
  });

  it('shows the too-short message from the API', async () => {
    mockApi({
      [check]: { status: 204 },
      [confirm]: { status: 422, body: { detail: { code: 'password_too_short' } } },
    });
    renderScreen();
    await fill('sunrise');
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 8 characters/);
  });

  it('refuses a mismatch without calling the API', async () => {
    const fetchMock = mockApi({ [check]: { status: 204 } });
    renderScreen();
    await fill('sunrise8', 'sunrise9');
    expect(await screen.findByText(/do not match/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('shows no form for an expired or used link', async () => {
    mockApi({ [check]: { status: 410, body: { detail: { code: 'link_invalid' } } } });
    renderScreen();
    expect(await screen.findByText('This link is no longer valid')).toBeInTheDocument();
    expect(screen.queryByLabelText('New password')).toBeNull();
  });
});
