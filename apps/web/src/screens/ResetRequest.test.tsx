import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import ResetRequest from './ResetRequest';
import { mockApi, press, typeInto } from '../testUtils';

describe('ResetRequest', () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each(['a@x.com', 'ghost@x.com'])('confirms the same way for %s', async (email) => {
    const fetchMock = mockApi({
      'POST /api/auth/password-reset/request': { status: 202, body: { status: 'sent' } },
    });
    render(<ResetRequest onBack={() => {}} />);
    typeInto('Email', email);
    press('Send reset link');
    expect(await screen.findByText(/a reset link is on its way/)).toHaveTextContent(
      `If an account exists for ${email}`,
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
