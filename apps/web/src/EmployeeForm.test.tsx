import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import EmployeeForm from './EmployeeForm';

// user-event is not a project dependency, so drive the form with fireEvent.
const user = {
  type: async (el: HTMLElement, text: string) => fireEvent.change(el, { target: { value: text } }),
  selectOptions: async (el: HTMLElement, label: string) => {
    const option = Array.from((el as HTMLSelectElement).options).find((o) => o.text === label || o.value === label);
    fireEvent.change(el, { target: { value: option?.value ?? label } });
  },
  click: async (el: HTMLElement) => fireEvent.click(el),
};
const userEvent = { ...user, setup: () => user };

const OPTIONS = { departments: ['Engineering'], managers: [{ id: 1, name: 'Priya Shah' }] };

function mockFetch(handler: (url: string, init?: RequestInit) => { status: number; body: unknown }) {
  const fn = vi.fn(async (url: string, init?: RequestInit) => {
    const { status, body } = handler(url, init);
    return { ok: status < 400, status, json: async () => body } as Response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

async function fillValid() {
  const user = userEvent.setup();
  await screen.findByRole('option', { name: 'Priya Shah' });
  await user.type(screen.getByLabelText('Full name'), 'Daniel Kowalski');
  await user.type(screen.getByLabelText('Work email'), 'daniel@northwind.example');
  await user.selectOptions(screen.getByLabelText('Department'), 'Engineering');
  await user.type(screen.getByLabelText('Job title'), 'Engineer');
  await user.selectOptions(screen.getByLabelText('Manager'), 'Priya Shah');
  await user.type(screen.getByLabelText('Start date'), '2026-01-12');
  return user;
}

describe('EmployeeForm', () => {
  it('refuses an empty submit without calling the API to create', async () => {
    const fetchFn = mockFetch(() => ({ status: 200, body: OPTIONS }));
    render(<EmployeeForm mode="create" />);
    await userEvent.click(screen.getByRole('button', { name: 'Create employee' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Fill in the 7 required fields');
    expect(fetchFn.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(0);
  });

  it('creates a record and shows the confirmation', async () => {
    mockFetch((_, init) =>
      init?.method === 'POST'
        ? { status: 201, body: { id: 5, invitation_sent: true } }
        : { status: 200, body: OPTIONS },
    );
    render(<EmployeeForm mode="create" />);
    const user = await fillValid();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Priya Shah' })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Create employee' }));
    expect(await screen.findByText('Employee record created')).toBeInTheDocument();
    expect(screen.getByText('Invitation email sent')).toBeInTheDocument();
  });

  it('shows the duplicate error next to the work email', async () => {
    mockFetch((_, init) =>
      init?.method === 'POST'
        ? { status: 409, body: { detail: 'x@y.z already belongs to Sam (EMP-0002).' } }
        : { status: 200, body: OPTIONS },
    );
    render(<EmployeeForm mode="create" />);
    const user = await fillValid();
    await user.click(screen.getByRole('button', { name: 'Create employee' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('EMP-0002');
    expect(screen.getByText('This work email already has a record.')).toBeInTheDocument();
  });

  it('shows the forbidden state on 403', async () => {
    mockFetch((_, init) =>
      init?.method === 'POST' ? { status: 403, body: {} } : { status: 200, body: OPTIONS },
    );
    render(<EmployeeForm mode="create" />);
    const user = await fillValid();
    await user.click(screen.getByRole('button', { name: 'Create employee' }));
    expect(await screen.findByText('Only HR can add employees')).toBeInTheDocument();
  });

  it('warns when Terminated is chosen on edit', async () => {
    mockFetch(() => ({ status: 200, body: OPTIONS }));
    const initial = {
      id: 1, employee_number: 'EMP-0001', name: 'A B', work_email: 'a@b.co', department: 'Engineering',
      job_title: 'T', manager_id: 1, start_date: '2026-01-01', status: 'Active' as const, phone: null,
      address: null, date_of_birth: null, emergency_contact_name: null, emergency_contact_phone: null,
    };
    render(<EmployeeForm mode="edit" initial={initial} />);
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'Terminated');
    expect(screen.getByText(/can no longer sign in/)).toBeInTheDocument();
  });
});
