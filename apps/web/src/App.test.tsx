import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { stubFetch } from './test/stubApi';

afterEach(() => vi.unstubAllGlobals());

describe('App shell', () => {
  function renderAt(path: string) {
    stubFetch((url) => {
      if (url === '/projects') return { body: [{ id: 1, name: 'Payments API' }] };
      if (url.startsWith('/projects/1/defects')) return { body: { items: [], total: 0 } };
      return { body: [] };
    });
    render(
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>,
    );
  }

  it('marks Boards as the current section', () => {
    renderAt('/projects/1/defects');
    // The nav is only collapsed on narrow screens, where CSS decides; query it regardless.
    const boards = screen.getByRole('link', { name: 'Boards', hidden: true });
    expect(boards).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Overview', hidden: true })).not.toHaveAttribute(
      'aria-current',
    );
    expect(screen.getAllByRole('main')).toHaveLength(1);
  });

  it('redirects / to the first project defect list with a single h1', async () => {
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Defects' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('loads the design tokens before the app styles', () => {
    const main = readFileSync('src/main.tsx', 'utf8');
    expect(main.indexOf('tokens.css')).toBeGreaterThan(-1);
    expect(main.indexOf('tokens.css')).toBeLessThan(main.indexOf('./index.css'));
  });
});
