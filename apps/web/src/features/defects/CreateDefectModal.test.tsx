import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MEMBERS, OPTIONS, bodiesOf, detail, stubFetch, summary } from '../../test/stubApi';
import DefectListPage from './DefectListPage';

function setup(createReply: { status?: number; body: unknown } = { status: 201, body: detail({ key: 'DEF-222' }) }) {
  const fetchMock = stubFetch((path, init) => {
    if (init.method === 'POST') return createReply;
    if (path.startsWith('/projects/1/defects')) return { body: { items: [summary()], total: 1 } };
    if (path === '/projects/1/members') return { body: MEMBERS };
    if (path === '/projects') return { body: [{ id: 1, name: 'Payments API' }] };
    return { body: OPTIONS };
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

async function openModal() {
  await screen.findByRole('link', { name: summary().title });
  await userEvent.click(screen.getByRole('button', { name: 'Report defect' }));
  const dialog = await screen.findByRole('dialog', { name: 'Report a defect' });
  await waitFor(() => expect(screen.getByLabelText('Severity', { selector: '#c-sev' }).children.length).toBeGreaterThan(1));
  return dialog;
}

const submit = () => userEvent.click(screen.getAllByRole('button', { name: 'Report defect' }).at(-1)!);

beforeEach(() => localStorage.setItem('userId', '1'));
afterEach(() => vi.unstubAllGlobals());

describe('CreateDefectModal', () => {
  it('rejects a blank title and a missing severity without a request', async () => {
    const fetchMock = setup();
    await openModal();
    await submit();
    expect(screen.getByText('Enter a title so people can recognise this defect.')).toBeVisible();
    expect(screen.getByText('Choose a severity.')).toBeVisible();
    expect(screen.getByLabelText('Title')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Title')).toHaveFocus();
    expect(bodiesOf(fetchMock, 'POST')).toHaveLength(0);
  });

  it('rejects a title of only spaces', async () => {
    const fetchMock = setup();
    await openModal();
    await userEvent.type(screen.getByLabelText('Title'), '   ');
    await userEvent.selectOptions(screen.getByLabelText('Severity', { selector: '#c-sev' }), 'Minor');
    await submit();
    expect(screen.getByText('Enter a title so people can recognise this defect.')).toBeVisible();
    expect(bodiesOf(fetchMock, 'POST')).toHaveLength(0);
  });

  it('creates a defect with only a title and severity and confirms it', async () => {
    const fetchMock = setup();
    await openModal();
    expect(screen.getByText(/Reporter: Priya Nair \(you\)\. Status starts as New/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Title'), 'Crash');
    await userEvent.selectOptions(screen.getByLabelText('Severity', { selector: '#c-sev' }), 'Minor');
    await submit();
    expect(await screen.findByText('DEF-222 reported. Status New, owner unassigned.')).toBeInTheDocument();
    expect(bodiesOf(fetchMock, 'POST')).toEqual([{ title: 'Crash', description: '', severity: 'Minor' }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows a server error in the modal and keeps the entries', async () => {
    setup({ status: 500, body: { detail: 'boom' } });
    await openModal();
    await userEvent.type(screen.getByLabelText('Title'), 'Crash');
    await userEvent.selectOptions(screen.getByLabelText('Severity', { selector: '#c-sev' }), 'Minor');
    await submit();
    expect(await screen.findByText(/We couldn’t report this defect/)).toBeInTheDocument();
    expect(screen.getByLabelText('Title')).toHaveValue('Crash');
  });

  it('closes on Escape and returns focus to the opener', async () => {
    setup();
    await openModal();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Report defect' })[0]).toHaveFocus();
  });
});
