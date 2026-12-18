export type SkippedRow = {
  row: number;
  name: string;
  email: string;
  kind: 'invalid' | 'duplicate';
  reason: string;
};

export type ImportReport = {
  total: number;
  created: number;
  invitations_sent: number;
  invitations_failed: number;
  skipped: SkippedRow[];
};

export type RefusalCode = 'unsupported_format' | 'missing_columns' | 'too_many_rows';

export class ImportRefusedError extends Error {
  code: RefusalCode;
  rowCount: number | null;

  constructor(code: RefusalCode, rowCount: number | null = null, message = code) {
    super(message);
    this.name = 'ImportRefusedError';
    this.code = code;
    this.rowCount = rowCount;
  }
}

export const TEMPLATE_URL = '/api/employee-imports/template';

export async function uploadEmployeeImport(file: File): Promise<ImportReport> {
  const body = new FormData();
  body.append('file', file);
  const response = await fetch('/api/employee-imports', { method: 'POST', body });
  if (response.status === 422) {
    const { detail } = await response.json();
    throw new ImportRefusedError(detail.code, detail.row_count ?? null, detail.message);
  }
  if (!response.ok) {
    throw new Error(`Import failed with status ${response.status}`);
  }
  return response.json();
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function skippedRowsToCsv(rows: SkippedRow[]): string {
  const header = ['Row', 'Name', 'Work email', 'Result', 'Reason'];
  const lines = rows.map((r) =>
    [r.row, r.name, r.email, r.kind === 'duplicate' ? 'Duplicate' : 'Invalid', r.reason]
      .map(csvCell)
      .join(','),
  );
  return [header.join(','), ...lines].join('\n');
}
