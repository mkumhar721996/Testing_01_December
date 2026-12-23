import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import AppShell from './AppShell';

afterEach(cleanup);

function navNames(name: string) {
  render(
    <AppShell user={{ id: '1', name, email: 'a@example.com' }} path="/runs" onNavigate={() => {}} onSignOut={() => {}}>
      <p>content</p>
    </AppShell>,
  );
  const names = screen.getAllByRole('link').map((a) => a.textContent);
  cleanup();
  return names;
}

describe('AppShell', () => {
  it('gives two different users the same navigation', () => {
    expect(navNames('Priya Raman')).toEqual(navNames('Tomás Quintero'));
    expect(navNames('Priya Raman')).toEqual(['Runs', 'New run', 'Team members']);
  });
});
