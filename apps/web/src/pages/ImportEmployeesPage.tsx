import { useState } from 'react';
import {
  ImportRefusedError,
  skippedRowsToCsv,
  TEMPLATE_URL,
  uploadEmployeeImport,
  type ImportReport,
} from '../api/employeeImports';
import FileDropzone from '../components/FileDropzone';
import ImportReportTable from '../components/ImportReportTable';
import iconSprite from '../../design/icons.svg?raw';
import styles from './ImportEmployeesPage.module.css';

const COLUMNS = ['Name', 'Work email', 'Department', 'Job title', 'Manager', 'Start date', 'Status'];
const ROW_LIMIT = 500;

type State =
  | { name: 'default' }
  | { name: 'validating'; fileName: string }
  | { name: 'importing' }
  | { name: 'wrong-format'; fileName: string }
  | { name: 'too-large'; fileName: string; rowCount: number }
  | { name: 'failed' }
  | { name: 'report'; report: ImportReport };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Confirms the browser can read the file before anything is uploaded.
function readFile(file: File): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

function DoneBadge({ label = 'Done' }: { label?: string }) {
  return (
    <span className="badge badge-success">
      <svg className="icon" aria-hidden="true">
        <use href="#i-check" />
      </svg>{' '}
      {label}
    </span>
  );
}

function downloadReport(report: ImportReport) {
  const blob = new Blob([skippedRowsToCsv(report.skipped)], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'skipped-rows.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function ReportView({ report, onReset }: { report: ImportReport; onReset: () => void }) {
  const skipped = report.skipped.length;
  const invalid = report.skipped.filter((r) => r.kind === 'invalid').length;
  const duplicate = skipped - invalid;
  const { created, invitations_failed: failed, invitations_sent: sent } = report;
  return (
    <div className="stack stack-lg">
      {skipped > 0 ? (
        <div className="alert alert-warning" role="status">
          <div>
            <strong>
              Import finished: {plural(created, 'employee', 'employees')} added,{' '}
              {plural(skipped, 'row', 'rows')} skipped.
            </strong>
            <div>
              The skipped rows are listed below with the reason. Fix them in your file and upload it again.
            </div>
          </div>
        </div>
      ) : (
        <div className="alert alert-success" role="status">
          <div>
            <strong>
              Import finished: all {plural(created, 'employee was', 'employees were')} added.
            </strong>
          </div>
        </div>
      )}
      {skipped > 0 && (
        <div className={styles.summary}>
          <div className="card stat">
            <span className="stat-label">Employees added</span>
            <span className="stat-value">{created}</span>
            <span className="stat-delta">of {report.total} rows in the file</span>
          </div>
          <div className="card stat">
            <span className="stat-label">Skipped: invalid</span>
            <span className="stat-value">{invalid}</span>
            <span className="stat-delta">No record or account created</span>
          </div>
          <div className="card stat">
            <span className="stat-label">Skipped: duplicate</span>
            <span className="stat-value">{duplicate}</span>
            <span className="stat-delta">Existing records unchanged</span>
          </div>
        </div>
      )}
      <section className="card stack" aria-label="What was done for the added employees">
        <ul className={styles.statusList}>
          <li>
            <DoneBadge /> {plural(created, 'employee record', 'employee records')} created, with the seven
            template fields
          </li>
          <li>
            <DoneBadge /> {plural(created, 'sign-in account', 'sign-in accounts')} created, one for each
            work email
          </li>
          {sent > 0 && (
            <li>
              <DoneBadge label="Sent" /> {plural(sent, 'invitation email', 'invitation emails')} sent so
              each person can set a password
            </li>
          )}
          {failed > 0 && (
            <li>
              <span className="badge badge-warning">Not sent</span>{' '}
              {plural(failed, 'invitation email', 'invitation emails')} did not send. The records and
              accounts were still created.
            </li>
          )}
          {skipped > 0 && (
            <li>
              <span className="badge badge-info">Unchanged</span> Existing employee records were not
              overwritten
            </li>
          )}
        </ul>
      </section>
      {skipped > 0 ? (
        <ImportReportTable rows={report.skipped} onDownload={() => downloadReport(report)} />
      ) : (
        <section
          className={`card empty-state ${styles.emptyState}`}
          aria-labelledby="no-skipped-heading"
        >
          <h2 className={styles.sectionTitle} id="no-skipped-heading">
            No rows were skipped
          </h2>
          <p className={`field-hint ${styles.flush}`}>
            Every row was valid and none matched an existing employee, so there is nothing to report.
          </p>
        </section>
      )}
      <div className="form-actions">
        <button type="button" className="btn btn-primary" onClick={onReset}>
          Import another file
        </button>
      </div>
    </div>
  );
}

export default function ImportEmployeesPage() {
  const [state, setState] = useState<State>({ name: 'default' });

  async function handleFile(file: File) {
    setState({ name: 'validating', fileName: file.name });
    try {
      await readFile(file);
    } catch {
      setState({ name: 'wrong-format', fileName: file.name });
      return;
    }
    setState({ name: 'importing' });
    try {
      setState({ name: 'report', report: await uploadEmployeeImport(file) });
    } catch (error) {
      if (error instanceof ImportRefusedError) {
        setState(
          error.code === 'too_many_rows'
            ? { name: 'too-large', fileName: file.name, rowCount: error.rowCount ?? ROW_LIMIT + 1 }
            : { name: 'wrong-format', fileName: file.name },
        );
      } else {
        setState({ name: 'failed' });
      }
    }
  }

  const showTemplate = state.name !== 'report';
  const showUpload = ['default', 'wrong-format', 'too-large', 'failed'].includes(state.name);

  return (
    <main className="app-content">
      <div hidden dangerouslySetInnerHTML={{ __html: iconSprite }} />
      <div className="page">
        <div className="page-header">
          <div className="page-title">
            <h1>Import employees</h1>
            <span className="field-hint">
              Load existing employees from an Excel or CSV file instead of adding each one by hand.
            </span>
          </div>
        </div>
        <div className="page-body form-page stack stack-lg">
          {showTemplate && (
            <section className="card stack" aria-labelledby="template-heading">
              <h2 className={styles.sectionTitle} id="template-heading">
                1. Use the standard template
              </h2>
              <p className={`field-hint ${styles.flush}`}>
                One row per employee, with these seven columns in the first row. Each file can hold up
                to {ROW_LIMIT} employees.
              </p>
              <ul className={styles.columns} aria-label="Template columns">
                {COLUMNS.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
              <div>
                <a className="btn btn-secondary" href={TEMPLATE_URL} download>
                  Download template
                </a>
              </div>
            </section>
          )}

          {state.name === 'wrong-format' && (
            <div className="alert alert-danger" role="alert">
              <div>
                <strong>We couldn’t read “{state.fileName}”. Nothing was imported.</strong>
                <div>Upload an Excel (.xlsx) or CSV (.csv) file that follows the standard template.</div>
              </div>
            </div>
          )}
          {state.name === 'too-large' && (
            <div className="alert alert-danger" role="alert">
              <div>
                <strong>
                  This file has {state.rowCount} employee rows, and the limit is {ROW_LIMIT}. Nothing was
                  imported.
                </strong>
                <div>
                  Split “{state.fileName}” into files of {ROW_LIMIT} rows or fewer, then upload them one
                  at a time.
                </div>
              </div>
            </div>
          )}
          {state.name === 'failed' && (
            <div className="alert alert-danger" role="alert">
              <div>
                <strong>
                  We couldn’t import this file. Nothing may have been added; check the employee list
                  before trying again.
                </strong>
              </div>
            </div>
          )}

          {showUpload && (
            <section className="card stack" aria-labelledby="upload-heading">
              <h2 className={styles.sectionTitle} id="upload-heading">
                2. Upload your file
              </h2>
              <FileDropzone
                accept=".xlsx,.csv"
                hint={`or drop it here. Excel (.xlsx) or CSV (.csv), up to ${ROW_LIMIT} rows.`}
                onFile={handleFile}
              />
            </section>
          )}

          {state.name === 'validating' && (
            <section
              className="card stack"
              role="status"
              aria-live="polite"
              aria-labelledby="validating-heading"
            >
              <h2 className={styles.sectionTitle} id="validating-heading">
                Checking {state.fileName}
              </h2>
              <p className={`field-hint ${styles.flush}`}>Reading the file. Nothing is created yet.</p>
              <div className={styles.rowSkeleton} aria-hidden="true">
                <div className="skeleton" />
                <div className="skeleton" />
                <div className="skeleton" />
              </div>
            </section>
          )}

          {state.name === 'importing' && (
            <section
              className="card stack"
              role="status"
              aria-live="polite"
              aria-labelledby="importing-heading"
            >
              <h2 className={styles.sectionTitle} id="importing-heading">
                Importing
              </h2>
              <div
                className={`progress ${styles.indeterminate}`}
                role="progressbar"
                aria-label="Import in progress"
              >
                <span />
              </div>
              <p className={`field-hint ${styles.flush}`}>
                Creating records and sign-in accounts, then sending invitations. Keep this page open.
              </p>
            </section>
          )}

          {state.name === 'report' && (
            <ReportView report={state.report} onReset={() => setState({ name: 'default' })} />
          )}
        </div>
      </div>
    </main>
  );
}
