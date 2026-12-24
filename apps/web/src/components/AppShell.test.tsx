import { fireEvent, render, screen, within } from '@testing-library/react';
import AppShell from './AppShell';

describe('AppShell', () => {
  it('lists the main navigation links', () => {
    render(<AppShell>content</AppShell>);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'School Manager',
      'Overview',
      'Boards',
      'My tasks',
      'Settings',
    ]);
    expect(within(nav).getByRole('link', { name: 'Overview' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('supplies the one h1 and toggles the menu', () => {
    render(<AppShell>content</AppShell>);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    const menu = screen.getByRole('button', { name: 'Menu' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
  });
});
