import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportReport } from '../api/employeeImports';
import { ImportRefusedError } from '../api/employeeImports';
import ImportEmployeesPage from './ImportEmployeesPage';

// A plain function rather than vi.fn(): vitest's spy wrapper leaves rejected promises unhandled.
const api = vi.hoisted(() => ({
  calls: 0,
  run: (() => Promise.reject(new Error('no upload set'))) as (file: File) => Promise<unknown>,
}));

vi.mock('../api/employeeImports', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/employeeImports')>()),
  uploadEmployeeImport: (file: File) => {
    api.calls += 1;
    return api.run(file);
  },
}));

const csv = () => new File(['x'], 'people.csv', { type: 'text/csv' });

function choose(file: File = csv()) {
  fireEvent.change(screen.getByLabelText(/choose file/i), { target: { files: [file] } });
}

const withSkips: ImportReport = {
  total: 4,
  created: 2,
  invitations_sent: 2,
  invitations_failed: 0,
  skipped: [
    { row: 3, name: '', email: 'k@x.test', kind: 'invalid', reason: 'Work email is not a valid address.' },
    { row: 4, name: 'Lena', email: 'l@x.test', kind: 'duplicate', reason: 'Work email already belongs to EMP-0001.' },
  ],
};

beforeEach(() => {
  api.calls = 0;
});

describe('ImportEmployeesPage', () => {
  it('shows the template and the upload card by default', () => {
    render(<ImportEmployeesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Import employees' })).toBeInTheDocument();
    expect(screen.getByText('Work email')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download template' })).toHaveAttribute(
      'href',
      '/api/employee-imports/template',
    );
    expect(screen.getByLabelText(/choose file/i)).toHaveAttribute('accept', '.xlsx,.csv');
  });

  it('shows each skipped row with its reason', async () => {
    api.run = () => Promise.resolve(withSkips);
    render(<ImportEmployeesPage />);
    choose();
    expect(await screen.findByRole('heading', { name: 'Skipped rows (2)' })).toBeInTheDocument();
    expect(screen.getByText('Work email is not a valid address.')).toBeInTheDocument();
    expect(screen.getByText('Empty')).toBeInTheDocument();
    expect(screen.getByText('Import finished: 2 employees added, 2 rows skipped.')).toBeInTheDocument();
    expect(screen.getByText('Duplicate')).toBeInTheDocument();
    expect(screen.getByText('Invalid')).toBeInTheDocument();
  });

  it('shows the complete state when nothing was skipped', async () => {
    api.run = () => Promise.resolve({ ...withSkips, total: 2, skipped: [] });
    render(<ImportEmployeesPage />);
    choose();
    expect(await screen.findByText('Import finished: all 2 employees were added.')).toBeInTheDocument();
    expect(screen.getByText('No rows were skipped')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Import another file' }));
    expect(screen.getByRole('heading', { name: '2. Upload your file' })).toBeInTheDocument();
  });

  it('warns when some invitations did not send', async () => {
    api.run = () => Promise.resolve({ ...withSkips, invitations_sent: 1, invitations_failed: 1 });
    render(<ImportEmployeesPage />);
    choose();
    expect(await screen.findByText(/1 invitation email did not send/)).toBeInTheDocument();
  });

  it('shows the importing state while the request runs', async () => {
    api.run = () => new Promise(() => {});
    render(<ImportEmployeesPage />);
    choose();
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Importing'));
    expect(screen.getByText(/Keep this page open/)).toBeInTheDocument();
  });

  it('shows the validating state while the file is read', async () => {
    api.run = () => new Promise(() => {});
    render(<ImportEmployeesPage />);
    choose();
    expect(screen.getByRole('status')).toHaveTextContent('Checking people.csv');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Importing'));
  });

  it('refuses a file with too many rows', async () => {
    api.run = () => Promise.reject(new ImportRefusedError('too_many_rows', 501));
    render(<ImportEmployeesPage />);
    choose();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This file has 501 employee rows, and the limit is 500. Nothing was imported.',
    );
    expect(screen.getByRole('heading', { name: '2. Upload your file' })).toBeInTheDocument();
  });

  it('refuses a file in the wrong format', async () => {
    api.run = () => Promise.reject(new ImportRefusedError('unsupported_format'));
    render(<ImportEmployeesPage />);
    choose(new File(['x'], 'list.pdf'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn’t read “list.pdf”. Nothing was imported.',
    );
  });

  it('shows a retry alert when the request fails', async () => {
    api.run = () => Promise.reject(new Error('boom'));
    render(<ImportEmployeesPage />);
    choose();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'We couldn’t import this file. Nothing may have been added; check the employee list before trying again.',
    );
  });

  it('accepts a dropped file', async () => {
    api.run = () => Promise.resolve({ ...withSkips, skipped: [] });
    render(<ImportEmployeesPage />);
    const zone = screen.getByTestId('dropzone');
    fireEvent.dragOver(zone);
    fireEvent.drop(zone, { dataTransfer: { files: [csv()] } });
    expect(await screen.findByText(/all 2 employees were added/)).toBeInTheDocument();
    expect(api.calls).toBe(1);
  });
});
