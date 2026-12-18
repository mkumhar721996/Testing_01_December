import { useCallback, useEffect, useState } from 'react';
import icons from '../../design/icons.svg';
import {
  DocumentsError,
  listDocuments,
  setHrOnly,
  type DocumentList,
  type EmployeeDocument,
} from './api';
import AttachDocumentModal from './AttachDocumentModal';
import DocumentTable from './DocumentTable';
import styles from './EmployeeDocuments.module.css';

type Props = { employeeId: number; employeeName?: string };

type Load =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'private' }
  | { status: 'ready'; data: DocumentList };

export default function EmployeeDocuments({ employeeId, employeeName = 'this employee' }: Props) {
  const firstName = employeeName.split(' ')[0];
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [attaching, setAttaching] = useState(false);
  const [refused, setRefused] = useState(false);
  const [toast, setToast] = useState('');

  const fetchList = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      setLoad({ status: 'ready', data: await listDocuments(employeeId) });
    } catch (error) {
      const isPrivate = error instanceof DocumentsError && error.kind === 'forbidden';
      setLoad({ status: isPrivate ? 'private' : 'error' });
    }
  }, [employeeId]);

  useEffect(() => {
    void fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  function update(change: (documents: EmployeeDocument[]) => EmployeeDocument[]) {
    setLoad((current) =>
      current.status === 'ready'
        ? { status: 'ready', data: { ...current.data, documents: change(current.data.documents) } }
        : current,
    );
  }

  async function toggle(document: EmployeeDocument) {
    const hrOnly = !document.hr_only;
    try {
      await setHrOnly(employeeId, document.id, hrOnly);
    } catch {
      setToast('We couldn’t change that document. Try again.');
      return;
    }
    update((docs) => docs.map((d) => (d.id === document.id ? { ...d, hr_only: hrOnly } : d)));
    setToast(hrOnly ? `Marked HR-only. ${firstName} no longer sees this document.` : `Now visible to ${firstName}.`);
  }

  const isHr = load.status === 'ready' && load.data.viewer_role === 'hr';
  const attachButton = (
    <button type="button" className="btn btn-primary" onClick={() => setAttaching(true)}>
      <svg className="icon" aria-hidden="true">
        <use href={`${icons}#i-plus`} />
      </svg>{' '}
      Attach document
    </button>
  );

  function body() {
    if (load.status === 'loading') {
      return (
        <div className="card stack" role="status" aria-live="polite">
          <p className="field-hint">Loading documents…</p>
          <div className={styles.rowSkeleton} aria-hidden="true">
            <div className="skeleton" />
            <div className="skeleton" />
            <div className="skeleton" />
          </div>
        </div>
      );
    }
    if (load.status === 'error') {
      return (
        <div className="alert alert-danger" role="alert">
          <div>
            <strong>We couldn’t load the documents on {firstName}’s record.</strong>
            <div>
              Your changes are safe and nothing was removed.{' '}
              <button type="button" className="btn btn-secondary" onClick={() => void fetchList()}>
                Try again
              </button>
            </div>
          </div>
        </div>
      );
    }
    if (load.status === 'private') {
      return (
        <div className="card empty-state">
          <h3 className={styles.sectionTitle}>Documents are private to {firstName} and HR</h3>
          <p className="field-hint">
            You can see the details your role allows, but not documents on someone else’s record.
          </p>
        </div>
      );
    }
    const { documents } = load.data;
    return (
      <div className="stack">
        <p className={styles.viewer}>
          {isHr ? (
            <>
              Viewing as <span className="badge badge-primary">HR</span>. HR-only documents are
              listed for you and hidden from {firstName}.
            </>
          ) : (
            <>
              Viewing as <span className="badge badge-info">Employee</span>, your own record.
            </>
          )}
        </p>
        {documents.length === 0 ? (
          <div className="card empty-state">
            {isHr ? (
              <>
                <h3 className={styles.sectionTitle}>No documents on {firstName}’s record yet</h3>
                <p className="field-hint">
                  Attach a contract, ID copy, certificate or offer letter. PDF, Word, JPEG or PNG,
                  up to 10 MB each.
                </p>
                {attachButton}
              </>
            ) : (
              <>
                <h3 className={styles.sectionTitle}>No documents to show yet</h3>
                <p className="field-hint">
                  Documents HR adds to your record appear here. Ask People operations if you expect
                  one.
                </p>
              </>
            )}
          </div>
        ) : (
          <DocumentTable documents={documents} isHr={isHr} onToggle={(d) => void toggle(d)} />
        )}
        {!isHr && documents.length > 0 && (
          <p className="field-hint">
            HR adds your documents. To add or replace one, ask People operations.
          </p>
        )}
      </div>
    );
  }

  return (
    <section className="stack" aria-labelledby="docs-h">
      <div className="cluster cluster-between">
        <h2 className={styles.sectionTitle} id="docs-h">
          Documents
        </h2>
        {isHr && (load.status === 'ready' && load.data.documents.length > 0) && attachButton}
      </div>
      {refused && (
        <div className="alert alert-danger" role="alert">
          <div>
            <strong>The document wasn’t attached.</strong>
            <div>Only HR can attach documents to an employee record.</div>
          </div>
        </div>
      )}
      {body()}
      {attaching && (
        <AttachDocumentModal
          employeeId={employeeId}
          employeeName={employeeName}
          firstName={firstName}
          onClose={() => setAttaching(false)}
          onAttached={(document) => {
            setAttaching(false);
            update((docs) => [document, ...docs]);
            setToast(`Document attached to ${firstName}’s record`);
          }}
          onRefused={() => {
            setAttaching(false);
            setRefused(true);
          }}
        />
      )}
      {toast && (
        <div className={styles.toast} role="status">
          {toast}
        </div>
      )}
    </section>
  );
}
