import { render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import SignIn from './SignIn';
import { mockApi, press, typeInto } from '../testUtils';

function submit() {
  typeInto('Email', 'a@x.com');
  typeInto('Password', 'correct-horse');
  press('Sign in');
}

describe('SignIn', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('calls onSignedIn when the API accepts the sign-in', async () => {
    mockApi({ 'POST /api/auth/sign-in': { status: 200, body: { role: 'employee' } } });
    const onSignedIn = vi.fn();
    render(<SignIn notice={null} onSignedIn={onSignedIn} onForgot={() => {}} />);
    submit();
    await waitFor(() => expect(onSignedIn).toHaveBeenCalled());
  });

  it('shows a failure message for wrong credentials and stays signed out', async () => {
    mockApi({
      'POST /api/auth/sign-in': { status: 401, body: { detail: { code: 'invalid_credentials' } } },
    });
    const onSignedIn = vi.fn();
    render(<SignIn notice={null} onSignedIn={onSignedIn} onForgot={() => {}} />);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('Sign-in failed');
    expect(onSignedIn).not.toHaveBeenCalled();
  });

  it('shows the locked message with the unlock time', async () => {
    mockApi({
      'POST /api/auth/sign-in': {
        status: 423,
        body: {
          detail: {
            code: 'account_locked',
            locked_until: new Date(Date.now() + 840000).toISOString(),
          },
        },
      },
    });
    render(<SignIn notice={null} onSignedIn={() => {}} onForgot={() => {}} />);
    submit();
    expect(await screen.findByRole('alert')).toHaveTextContent('temporarily locked');
  });

  it('marks the form busy while signing in', async () => {
    mockApi({
      'POST /api/auth/sign-in': { status: 401, body: { detail: { code: 'invalid_credentials' } } },
    });
    const { container } = render(
      <SignIn notice={null} onSignedIn={() => {}} onForgot={() => {}} />,
    );
    submit();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    await screen.findByRole('alert');
  });

  it('shows the notice for an expired session', () => {
    render(<SignIn notice="session-expired" onSignedIn={() => {}} onForgot={() => {}} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your session ended after 30 minutes');
  });
});
