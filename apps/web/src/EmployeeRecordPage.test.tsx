import { render, screen } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import EmployeeRecordPage from './EmployeeRecordPage';

const EMPLOYEE = {
  id: 2, employee_number: 'EMP-0002', name: 'Daniel Kowalski', work_email: 'd@northwind.example',
  department: 'Engineering', job_title: 'Engineer', manager_id: 1, start_date: '2026-01-12',
  status: 'On leave', phone: null, address: null, date_of_birth: null,
  emergency_contact_name: null, emergency_contact_phone: null,
};

function mockFetch(employeeStatus: number) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/auth/me')) return { ok: true, status: 200, json: async () => ({ is_hr: true }) };
      if (url.endsWith('/employees/options'))
        return { ok: true, status: 200, json: async () => ({ departments: [], managers: [{ id: 1, name: 'Priya Shah' }] }) };
      return {
        ok: employeeStatus < 400,
        status: employeeStatus,
        json: async () => (employeeStatus < 400 ? EMPLOYEE : { detail: 'Employee not found.' }),
      };
    }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('EmployeeRecordPage', () => {
  it('shows the record, the status and "Not provided" for empty personal details', async () => {
    mockFetch(200);
    render(<EmployeeRecordPage id={2} />);
    expect(await screen.findByRole('heading', { name: 'Daniel Kowalski' })).toBeInTheDocument();
    expect(screen.getByText('On leave')).toBeInTheDocument();
    expect(screen.getByText('Priya Shah')).toBeInTheDocument();
    expect(screen.getAllByText('Not provided')).toHaveLength(5);
    expect(await screen.findByRole('link', { name: 'Edit record' })).toBeInTheDocument();
  });

  it('shows the not-found state and none of the record', async () => {
    mockFetch(404);
    render(<EmployeeRecordPage id={2} />);
    expect(await screen.findByText("We couldn't find that employee")).toBeInTheDocument();
    expect(screen.queryByText('Daniel Kowalski')).not.toBeInTheDocument();
  });
});
