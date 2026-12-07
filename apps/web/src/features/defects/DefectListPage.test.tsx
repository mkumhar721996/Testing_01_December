import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MEMBERS, OPTIONS, stubFetch, summary, type Reply } from '../../test/stubApi';
import DefectListPage from './DefectListPage';

const ROWS = [
  summary(),
  summary({
    id: 209,
    key: 'DEF-209',
    title: 'Refund webhook is sent twice',
    severity: 'Major',
    priority: 'High',
    assignee: { id: 3, name: 'Leila Haddad' },
  }),
];

function setup(list: (path: string) => Reply = () => ({ body: { items: ROWS, total: 2 } })) {
  const fetchMock = stubFetch((path) => {
    if (path.startsWith('/projects/1/defects')) return list(path);
    if (path === '/projects/1/members') return { body: MEMBERS };
    if (path === '/projects') return { body: [{ id: 1, name: 'Payments API' }] };
    if (path === '/meta/defect-options') return { body: OPTIONS };
    return { status: 404, body: { detail: 'Not found' } };
  });
  render(
    <MemoryRouter initialEntries={['/projects/1/defects']}>
      <Routes>
        <Route path="/projects/:projectId/defects" element={<DefectListPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return fetchMock;
}

const listCalls = (mock: ReturnType<typeof setup>) =>
  mock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/defects?') || url.endsWith('/defects'));

beforeEach(() => localStorage.setItem('userId', '1'));
afterEach(() => vi.unstubAllGlobals());

describe('DefectListPage', () => {
  it('lists defects with status, severity and owner', async () => {
    setup();
    expect(await screen.findByRole('link', { name: 'Refund webhook is sent twice' })).toBeInTheDocument();
    const unassigned = screen.getByRole('row', { name: /DEF-221/ });
    expect(within(unassigned).getByText('Unassigned')).toBeInTheDocument();
    expect(within(unassigned).getByText('Minor')).toBeInTheDocument();
    expect(within(unassigned).getByText('New')).toBeInTheDocument();
    expect(within(unassigned).getByText('Not set')).toBeInTheDocument();
    const assigned = screen.getByRole('row', { name: /DEF-209/ });
    expect(within(assigned).getByText('Leila Haddad')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Defects' })).toBeInTheDocument();
  });

  it('offers exactly the severity and priority choices from the API', async () => {
    setup();
    const severity = screen.getByLabelText('Severity');
    await waitFor(() => expect(within(severity).getAllByRole('option')).toHaveLength(5));
    expect(within(severity).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All severities', 'Critical', 'Major', 'Minor', 'Trivial',
    ]);
    expect(
      within(screen.getByLabelText('Priority')).getAllByRole('option').map((o) => o.textContent),
    ).toEqual(['All priorities', 'High', 'Medium', 'Low']);
  });

  it('searches free text', async () => {
    const fetchMock = setup();
    await screen.findByRole('link', { name: 'Refund webhook is sent twice' });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search defects' }), 'timeout');
    await waitFor(() => expect(listCalls(fetchMock).at(-1)).toContain('q=timeout'));
  });

  it.each([
    ['Severity', 'Critical', 'severity=Critical'],
    ['Status', 'Resolved', 'status=Resolved'],
    ['Priority', 'Low', 'priority=Low'],
    ['Owner', 'Unassigned', 'assignee=none'],
    ['Owner', 'Leila Haddad', 'assignee=3'],
    ['Reporter', 'Priya Nair', 'reporter=1'],
  ])('filters by %s %s', async (label, option, param) => {
    const fetchMock = setup();
    await screen.findByRole('link', { name: 'Refund webhook is sent twice' });
    await waitFor(() => expect(within(screen.getByLabelText(label)).getAllByRole('option').length).toBeGreaterThan(1));
    await userEvent.selectOptions(screen.getByLabelText(label), option);
    await waitFor(() => expect(listCalls(fetchMock).at(-1)).toContain(param));
  });

  it('shows a skeleton while loading', () => {
    setup(() => ({ body: { items: [], total: 0 } }));
    expect(screen.getByText('Loading defects…')).toBeInTheDocument();
    expect(screen.getByText('Loading defects…').parentElement).toHaveAttribute('aria-busy', 'true');
  });

  it('invites the first report when the project has no defects', async () => {
    setup(() => ({ body: { items: [], total: 0 } }));
    expect(await screen.findByText('No defects reported yet')).toBeInTheDocument();
  });

  it('clears the search from the no-results state', async () => {
    const fetchMock = setup((path) =>
      path.includes('q=ledger') ? { body: { items: [], total: 0 } } : { body: { items: ROWS, total: 2 } },
    );
    await screen.findByRole('link', { name: 'Refund webhook is sent twice' });
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search defects' }), 'ledger');
    expect(await screen.findByText('No defects match')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(await screen.findByRole('link', { name: 'Refund webhook is sent twice' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search defects' })).toHaveValue('');
    expect(listCalls(fetchMock).at(-1)).not.toContain('q=');
  });

  it('shows an error and retries', async () => {
    let calls = 0;
    const fetchMock = setup(() =>
      ++calls === 1 ? { status: 500, body: { detail: 'boom' } } : { body: { items: ROWS, total: 2 } },
    );
    expect(await screen.findByText('We couldn’t load the defects')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Refund webhook is sent twice' })).toBeInTheDocument();
    expect(listCalls(fetchMock)).toHaveLength(2);
  });

  it('ignores a slow response that was superseded by a newer search', async () => {
    let releaseSlow: () => void = () => {};
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const path = String(url).replace(/^\/api/, '');
        if (path.startsWith('/projects/1/defects')) {
          if (path.includes('q=ledger')) return json({ items: [ROWS[0]], total: 1 });
          await new Promise<void>((resolve) => {
            releaseSlow = resolve;
          });
          return json({ items: ROWS, total: 2 });
        }
        if (path === '/projects/1/members') return json(MEMBERS);
        if (path === '/projects') return json([{ id: 1, name: 'Payments API' }]);
        return json(OPTIONS);
      }),
    );
    render(
      <MemoryRouter initialEntries={['/projects/1/defects']}>
        <Routes>
          <Route path="/projects/:projectId/defects" element={<DefectListPage />} />
        </Routes>
      </MemoryRouter>,
    );
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search defects' }), 'ledger');
    expect(await screen.findByRole('link', { name: ROWS[0].title })).toBeInTheDocument();
    releaseSlow();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('link', { name: 'Refund webhook is sent twice' })).not.toBeInTheDocument();
  });

  it('sends the caller in X-User-Id', async () => {
    const fetchMock = setup();
    await screen.findByRole('link', { name: 'Refund webhook is sent twice' });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/projects/1/defects'),
      expect.objectContaining({ headers: expect.objectContaining({ 'X-User-Id': '1' }) }),
    );
  });
});
