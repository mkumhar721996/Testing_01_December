import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import EmployeeDocuments from './EmployeeDocuments';

type Doc = {
  id: number;
  doc_type: string;
  file_name: string;
  size_bytes: number;
  created_at: string;
  hr_only?: boolean;
};

const doc = (id: number, name: string, hrOnly?: boolean): Doc => ({
  id,
  doc_type: 'Contract',
  file_name: name,
  size_bytes: 2048,
  created_at: '2025-01-14T10:00:00Z',
  ...(hrOnly === undefined ? {} : { hr_only: hrOnly }),
});

const json = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

let fetchMock: ReturnType<typeof vi.fn>;

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  fetchMock = vi.fn(handler);
  vi.stubGlobal('fetch', fetchMock);
}

afterEach(() => vi.unstubAllGlobals());

const hrList = (docs: Doc[]) => json(200, { viewer_role: 'hr', documents: docs });

describe('EmployeeDocuments', () => {
  it('shows a loading status first', () => {
    mockFetch(() => new Promise(() => {}));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });

  it('lists documents for HR with visibility badges and an attach button', async () => {
    mockFetch(() => hrList([doc(1, 'a.pdf', false), doc(2, 'id.jpg', true)]));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText('id.jpg')).toBeInTheDocument();
    expect(screen.getByText('HR-only')).toBeInTheDocument();
    expect(screen.getByText('Visible to employee')).toBeInTheDocument();
    expect(screen.getByText('2 documents, 1 HR-only')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Attach document' }).length).toBeGreaterThan(0);
  });

  it('shows the HR empty state with one attach action', async () => {
    mockFetch(() => hrList([]));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText('No documents on Priya’s record yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Attach document' })).toHaveLength(1);
  });

  it('shows an employee only their rows, with no attach button', async () => {
    mockFetch(() => json(200, { viewer_role: 'self', documents: [doc(1, 'a.pdf')] }));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText('a.pdf')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Attach document/ })).not.toBeInTheDocument();
    expect(screen.queryByText('HR-only')).not.toBeInTheDocument();
  });

  it('tells an employee with nothing visible that none are shown yet', async () => {
    mockFetch(() => json(200, { viewer_role: 'self', documents: [] }));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText('No documents to show yet')).toBeInTheDocument();
  });

  it('shows the private state on 403', async () => {
    mockFetch(() => json(403, { detail: 'no' }));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText(/Documents are private to Priya and HR/)).toBeInTheDocument();
  });

  it('shows an error and retries', async () => {
    let calls = 0;
    mockFetch(() => (++calls === 1 ? json(500, {}) : hrList([doc(1, 'a.pdf', false)])));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    expect(await screen.findByText(/We couldn’t load the documents/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('a.pdf')).toBeInTheDocument();
  });

  it('attaches a document by posting form data', async () => {
    const rows: Doc[] = [];
    mockFetch((_url, init) => {
      if (init?.method === 'POST') {
        rows.push(doc(1, 'new.pdf', false));
        return json(201, rows[0]);
      }
      return hrList(rows);
    });
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach document' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Document type'), { target: { value: 'Contract' } });
    fireEvent.change(within(dialog).getByLabelText('File'), {
      target: { files: [new File(['%PDF-1.4'], 'new.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Attach document' }));
    expect(await screen.findByText('new.pdf')).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST');
    expect(post?.[1]?.body).toBeInstanceOf(FormData);
    expect((post?.[1]?.body as FormData).get('doc_type')).toBe('Contract');
    expect(screen.getByText('Document attached to Priya’s record')).toBeInTheDocument();
  });

  it('refuses a bad file beside the field and sends nothing', async () => {
    mockFetch(() => hrList([]));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach document' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Document type'), { target: { value: 'Contract' } });
    fireEvent.change(within(dialog).getByLabelText('File'), {
      target: { files: [new File(['x'], 'payroll.xlsx')] },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Attach document' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('can’t be attached');
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('shows the refusal when the server answers 403 on attach', async () => {
    mockFetch((_url, init) => (init?.method === 'POST' ? json(403, {}) : hrList([])));
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach document' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Document type'), { target: { value: 'Contract' } });
    fireEvent.change(within(dialog).getByLabelText('File'), {
      target: { files: [new File(['%PDF'], 'a.pdf', { type: 'application/pdf' })] },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Attach document' }));
    await waitFor(() =>
      expect(screen.getByText(/The document wasn’t attached/)).toBeInTheDocument(),
    );
  });

  it('toggles HR-only with PATCH and flips the badge', async () => {
    mockFetch((_url, init) =>
      init?.method === 'PATCH' ? json(200, doc(1, 'a.pdf', true)) : hrList([doc(1, 'a.pdf', false)]),
    );
    render(<EmployeeDocuments employeeId={7} employeeName="Priya" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Mark HR-only: a.pdf' }));
    expect(await screen.findByText('HR-only')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show to employee: a.pdf' })).toBeInTheDocument();
    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === 'PATCH');
    expect(patch?.[0]).toBe('/employees/7/documents/1');
  });
});
