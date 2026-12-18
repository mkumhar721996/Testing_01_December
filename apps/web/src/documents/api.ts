export const DOC_TYPES = ['Contract', 'ID copy', 'Certificate', 'Offer letter'] as const;
export type DocType = (typeof DOC_TYPES)[number];

export type EmployeeDocument = {
  id: number;
  doc_type: string;
  file_name: string;
  size_bytes: number;
  created_at: string;
  /** Present for HR only: employees are never told HR-only documents exist. */
  hr_only?: boolean;
};

export type DocumentList = { viewer_role: 'hr' | 'self'; documents: EmployeeDocument[] };

export type ErrorKind = 'forbidden' | 'too-large' | 'bad-type' | 'invalid' | 'failed';

export class DocumentsError extends Error {
  constructor(
    public kind: ErrorKind,
    message: string,
  ) {
    super(message);
  }
}

const KINDS: Record<number, ErrorKind> = {
  403: 'forbidden',
  413: 'too-large',
  415: 'bad-type',
  422: 'invalid',
};

async function send<T>(url: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch {
    throw new DocumentsError('failed', 'Network error');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new DocumentsError(
      KINDS[response.status] ?? 'failed',
      typeof body.detail === 'string' ? body.detail : 'Request failed',
    );
  }
  return response.json() as Promise<T>;
}

const base = (employeeId: number) => `/employees/${employeeId}/documents`;

export const listDocuments = (employeeId: number) => send<DocumentList>(base(employeeId));

export function attachDocument(
  employeeId: number,
  { docType, file, hrOnly }: { docType: string; file: File; hrOnly: boolean },
) {
  const form = new FormData();
  form.append('doc_type', docType);
  form.append('file', file);
  form.append('hr_only', String(hrOnly));
  return send<EmployeeDocument>(base(employeeId), { method: 'POST', body: form });
}

export const setHrOnly = (employeeId: number, documentId: number, hrOnly: boolean) =>
  send<EmployeeDocument>(`${base(employeeId)}/${documentId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hr_only: hrOnly }),
  });
