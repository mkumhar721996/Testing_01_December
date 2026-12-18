import { afterEach, describe, expect, it, vi } from 'vitest';
import { ImportRefusedError, skippedRowsToCsv, uploadEmployeeImport } from './employeeImports';

const file = new File(['a'], 'people.csv', { type: 'text/csv' });

function respond(status: number, body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }),
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('uploadEmployeeImport', () => {
  it('posts the file as multipart and returns the report', async () => {
    const report = { total: 1, created: 1, invitations_sent: 1, invitations_failed: 0, skipped: [] };
    respond(200, report);
    await expect(uploadEmployeeImport(file)).resolves.toEqual(report);
    const [url, init] = (fetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/employee-imports');
    expect(init.method).toBe('POST');
    expect((init.body as FormData).get('file')).toBe(file);
  });

  it('maps a 422 refusal to ImportRefusedError', async () => {
    respond(422, {
      detail: { code: 'too_many_rows', message: 'x', row_count: 501, limit: 500 },
    });
    await expect(uploadEmployeeImport(file)).rejects.toMatchObject({
      name: 'ImportRefusedError',
      code: 'too_many_rows',
      rowCount: 501,
    });
    await expect(uploadEmployeeImport(file)).rejects.toBeInstanceOf(ImportRefusedError);
  });

  it('throws a plain error on a server failure', async () => {
    respond(500, {});
    await expect(uploadEmployeeImport(file)).rejects.not.toBeInstanceOf(ImportRefusedError);
  });
});

describe('skippedRowsToCsv', () => {
  it('quotes commas and quotes', () => {
    const csv = skippedRowsToCsv([
      { row: 4, name: 'Fischer, Lena', email: 'l@x.test', kind: 'duplicate', reason: 'Said "no"' },
    ]);
    expect(csv.split('\n')).toEqual([
      'Row,Name,Work email,Result,Reason',
      '4,"Fischer, Lena",l@x.test,Duplicate,"Said ""no"""',
    ]);
  });
});
