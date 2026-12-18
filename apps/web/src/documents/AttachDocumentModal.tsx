import { useState, type FormEvent } from 'react';
import { DOC_TYPES, DocumentsError, attachDocument, type EmployeeDocument } from './api';
import { ACCEPT, validateFile } from './validateFile';
import styles from './EmployeeDocuments.module.css';

type Props = {
  employeeId: number;
  employeeName: string;
  firstName: string;
  onClose: () => void;
  onAttached: (document: EmployeeDocument) => void;
  onRefused: () => void;
};

export default function AttachDocumentModal({
  employeeId,
  employeeName,
  firstName,
  onClose,
  onAttached,
  onRefused,
}: Props) {
  const [docType, setDocType] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [hrOnly, setHrOnly] = useState(false);
  const [typeError, setTypeError] = useState('');
  const [fileError, setFileError] = useState('');
  const [pending, setPending] = useState(false);

  function chooseFile(chosen: File | null) {
    setFile(chosen);
    setFileError(chosen ? validateFile(chosen.name, chosen.size) : '');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missingType = docType ? '' : 'Choose the type of document.';
    const problem = file ? validateFile(file.name, file.size) : 'Choose a file to attach.';
    setTypeError(missingType);
    setFileError(problem);
    if (missingType || problem || !file) return;
    setPending(true);
    try {
      onAttached(await attachDocument(employeeId, { docType, file, hrOnly }));
    } catch (error) {
      setPending(false);
      if (error instanceof DocumentsError && error.kind === 'forbidden') return onRefused();
      setFileError(
        error instanceof DocumentsError && error.kind !== 'failed'
          ? error.message
          : 'We couldn’t attach the document. Try again.',
      );
    }
  }

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="attach-h">
        <form noValidate className={styles.modalBody} onSubmit={submit}>
          <h2 className={styles.sectionTitle} id="attach-h">
            Attach document to {employeeName}
          </h2>
          <div className="field">
            <label htmlFor="doc-type">Document type</label>
            <select
              className={styles.select}
              id="doc-type"
              value={docType}
              aria-describedby="type-err"
              aria-invalid={typeError ? true : undefined}
              onChange={(e) => setDocType(e.target.value)}
            >
              <option value="">Choose a type</option>
              {DOC_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            {typeError && (
              <span className="field-error" id="type-err">
                {typeError}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor="doc-file">File</label>
            <input
              className="input"
              type="file"
              id="doc-file"
              accept={ACCEPT}
              aria-describedby="file-hint file-err"
              aria-invalid={fileError ? true : undefined}
              onChange={(e) => chooseFile(e.target.files?.[0] ?? null)}
            />
            <span className="field-hint" id="file-hint">
              PDF, Word (.doc, .docx), JPEG or PNG. Up to 10 MB.
            </span>
            {fileError && (
              <span className="field-error" id="file-err" role="alert">
                {fileError}
              </span>
            )}
          </div>
          <div className="check-row">
            <input
              type="checkbox"
              className="checkbox"
              id="doc-hr"
              checked={hrOnly}
              onChange={(e) => setHrOnly(e.target.checked)}
            />
            <label htmlFor="doc-hr">
              HR-only <span className="field-hint">{firstName} will not see this document.</span>
            </label>
          </div>
          <div className={styles.modalActions}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? 'Attaching…' : 'Attach document'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
