import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { DefectDetail } from '../../api/types';
import { MEMBERS, OPTIONS, bodiesOf, detail, stubFetch, type Reply } from '../../test/stubApi';
import DefectDetailPage from './DefectDetailPage';

const MANAGER = { can_edit_text: false, can_triage: true };
const REPORTER = { can_edit_text: true, can_triage: false };
const READ_ONLY = { can_edit_text: false, can_triage: false };

function setup(initial: DefectDetail, patch?: (body: Record<string, unknown>) => Reply) {
  let current = initial;
  const fetchMock = stubFetch((path, init) => {
    if (path === '/defects/7' && init.method === 'PATCH') {
      const reply = patch?.(JSON.parse(String(init.body)));
      if (reply) return reply;
      const { assignee_id: ownerId, ...fields } = JSON.parse(String(init.body));
      current = { ...current, ...fields };
      if (ownerId !== undefined) {
        current.assignee = MEMBERS.find((m) => m.id === ownerId) ?? null;
      }
      return { body: current };
    }
    if (path === '/defects/7') return { body: current };
    if (path === '/defects/404') return { status: 404, body: { detail: 'Not found' } };
    if (path === '/projects/1/members') return { body: MEMBERS };
    if (path === '/meta/defect-options') return { body: OPTIONS };
    return { status: 404, body: { detail: 'Not found' } };
  });
  render(
    <MemoryRouter initialEntries={['/defects/7']}>
      <Routes>
        <Route path="/defects/:defectId" element={<DefectDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
  return fetchMock;
}

beforeEach(() => localStorage.setItem('userId', '2'));
afterEach(() => vi.unstubAllGlobals());

describe('DefectDetailPage', () => {
  it('shows the defect fields', async () => {
    setup(detail({ permissions: READ_ONLY, priority: 'High', assignee: MEMBERS[2] }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Old' })).toBeInTheDocument();
    expect(screen.getByText('It is wrong')).toBeInTheDocument();
    expect(screen.getByText('DEF-7 in Payments API')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('Leila Haddad')).toBeInTheDocument();
    expect(screen.getByText('Minor')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(screen.getAllByText('Priya Nair').length).toBeGreaterThan(0);
  });

  it('lets a manager set severity, priority and owner', async () => {
    const fetchMock = setup(detail({ permissions: MANAGER }));
    const severity = await screen.findByLabelText('Severity');
    await within(severity).findByRole('option', { name: 'Critical' });
    await userEvent.selectOptions(severity, 'Critical');
    expect(await screen.findByText('Severity set to Critical')).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Priority'), 'High');
    expect(await screen.findByText('Priority set to High')).toBeInTheDocument();
    await within(screen.getByLabelText('Owner')).findByRole('option', { name: 'Leila Haddad' });
    await userEvent.selectOptions(screen.getByLabelText('Owner'), 'Leila Haddad');
    expect(await screen.findByText('Owner set to Leila Haddad')).toBeInTheDocument();
    expect(bodiesOf(fetchMock, 'PATCH')).toEqual([
      { severity: 'Critical' },
      { priority: 'High' },
      { assignee_id: 3 },
    ]);
    expect(screen.getByLabelText('Owner')).toHaveFocus();
    expect((screen.getByLabelText('Owner') as HTMLSelectElement).value).toBe('3');
  });

  it('offers Unassigned plus the project members as owners, and the exact choices', async () => {
    setup(detail({ permissions: MANAGER }));
    const owner = await screen.findByLabelText('Owner');
    await within(owner).findByRole('option', { name: 'Leila Haddad' });
    expect(within(owner).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Unassigned', 'Priya Nair', 'Marcus Webb', 'Leila Haddad',
    ]);
    expect(within(screen.getByLabelText('Severity')).getAllByRole('option').map((o) => o.textContent)).toEqual(
      OPTIONS.severities,
    );
    expect(within(screen.getByLabelText('Priority')).getAllByRole('option').map((o) => o.textContent)).toEqual(
      OPTIONS.priorities,
    );
  });

  it('shows triage fields read only when the API says the viewer cannot triage', async () => {
    setup(detail({ permissions: REPORTER }));
    await screen.findByRole('heading', { level: 1, name: 'Old' });
    expect(screen.queryByRole('combobox', { name: 'Severity' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Owner' })).not.toBeInTheDocument();
    expect(screen.getAllByText('Only a project manager can change this.')).toHaveLength(3);
  });

  it('lets the reporter save a new title and description', async () => {
    const fetchMock = setup(detail({ permissions: REPORTER }));
    const title = await screen.findByLabelText('Title');
    await userEvent.clear(title);
    await userEvent.type(title, 'New');
    await userEvent.clear(screen.getByLabelText('Description'));
    await userEvent.type(screen.getByLabelText('Description'), 'Newer');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'New' })).toBeInTheDocument();
    expect(bodiesOf(fetchMock, 'PATCH')).toEqual([{ title: 'New', description: 'Newer' }]);
    expect(screen.getByLabelText('Description')).toHaveValue('Newer');
  });

  it('does not save a blank title', async () => {
    const fetchMock = setup(detail({ permissions: REPORTER }));
    await userEvent.clear(await screen.findByLabelText('Title'));
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(screen.getByText('Enter a title. Your description is still here.')).toBeInTheDocument();
    expect(bodiesOf(fetchMock, 'PATCH')).toHaveLength(0);
  });

  it('keeps the previous values and shows the error when saving fails', async () => {
    setup(detail({ permissions: REPORTER }), () => ({ status: 500, body: { detail: 'Server down' } }));
    const title = await screen.findByLabelText('Title');
    await userEvent.clear(title);
    await userEvent.type(title, 'New');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText(/Server down/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Old' })).toBeInTheDocument();
  });

  it('keeps the previous severity when a manager change fails', async () => {
    setup(detail({ permissions: MANAGER }), () => ({ status: 403, body: { detail: 'Nope' } }));
    const severity = await screen.findByLabelText('Severity');
    await within(severity).findByRole('option', { name: 'Critical' });
    await userEvent.selectOptions(severity, 'Critical');
    expect(await screen.findByText(/Nope/)).toBeInTheDocument();
    expect((screen.getByLabelText('Severity') as HTMLSelectElement).value).toBe('Minor');
  });

  it('shows title and description as text for a member who is not the reporter', async () => {
    setup(detail({ permissions: READ_ONLY }));
    await screen.findByRole('heading', { level: 1, name: 'Old' });
    expect(screen.queryByLabelText('Title')).not.toBeInTheDocument();
    expect(screen.getByText('Only the reporter can change the title and description.')).toBeInTheDocument();
  });

  it('lets the reporter edit the description of a resolved defect', async () => {
    setup(detail({ permissions: REPORTER, status: 'Resolved' }));
    expect(await screen.findByLabelText('Description')).toBeEnabled();
    expect(screen.getByText('This defect is resolved. The reporter can still update its description.')).toBeInTheDocument();
  });

  it('lists history entries', async () => {
    setup(
      detail({
        history: [
          { at: '2026-12-06T09:00:00Z', actor: MEMBERS[0], field: 'title', text: 'Changed the title from "Old" to "New"' },
          { at: '2026-11-20T09:00:00Z', actor: MEMBERS[0], field: 'created', text: 'Reported this defect' },
        ],
      }),
    );
    expect(await screen.findByText(/Changed the title from "Old" to "New"/)).toBeInTheDocument();
    expect(screen.getByText('Reported this defect')).toBeInTheDocument();
  });

  it('warns when a removed member left the defect unassigned', async () => {
    setup(
      detail({
        permissions: MANAGER,
        history: [
          { at: '2026-12-05T09:00:00Z', actor: MEMBERS[1], field: 'assignee', text: 'Sam Okafor removed from the project; owner cleared' },
        ],
      }),
    );
    expect(await screen.findByText(/Sam Okafor was removed from this project/)).toBeInTheDocument();
  });

  it('explains that defects cannot be deleted and calls no API', async () => {
    const fetchMock = setup(detail({ permissions: MANAGER }));
    await userEvent.click(await screen.findByRole('button', { name: 'Delete defect' }));
    expect(screen.getByRole('dialog', { name: 'Defects can’t be deleted' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Back to defect' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false);
  });

  it('shows a not-found message for an unknown defect', async () => {
    stubFetch(() => ({ status: 404, body: { detail: 'Not found' } }));
    render(
      <MemoryRouter initialEntries={['/defects/404']}>
        <Routes>
          <Route path="/defects/:defectId" element={<DefectDetailPage />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(await screen.findByText('We couldn’t find this defect')).toBeInTheDocument();
  });
});
