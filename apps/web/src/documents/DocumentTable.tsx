import type { EmployeeDocument } from './api';
import styles from './EmployeeDocuments.module.css';

type Props = {
  documents: EmployeeDocument[];
  isHr: boolean;
  onToggle?: (document: EmployeeDocument) => void;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function formatSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function DocumentTable({ documents, isHr, onToggle }: Props) {
  const hrOnlyCount = documents.filter((d) => d.hr_only).length;
  const caption = isHr
    ? `${documents.length} documents, ${hrOnlyCount} HR-only`
    : `${documents.length} documents`;
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className={`field-hint ${styles.caption}`}>{caption}</caption>
        <thead>
          <tr>
            <th scope="col">Document</th>
            <th scope="col">Type</th>
            <th scope="col">Added</th>
            <th scope="col">Size</th>
            {isHr && <th scope="col">Visibility</th>}
            {isHr && <th scope="col">Actions</th>}
          </tr>
        </thead>
        <tbody>
          {documents.map((d) => {
            const action = d.hr_only ? 'Show to employee' : 'Mark HR-only';
            return (
              <tr key={d.id}>
                <td className={styles.fileCell} data-label="Document">
                  {d.file_name}
                </td>
                <td data-label="Type">{d.doc_type}</td>
                <td data-label="Added">{formatDate(d.created_at)}</td>
                <td data-label="Size">{formatSize(d.size_bytes)}</td>
                {isHr && (
                  <td data-label="Visibility">
                    {d.hr_only ? (
                      <span className="badge badge-warning">HR-only</span>
                    ) : (
                      <span className="badge badge-info">Visible to employee</span>
                    )}
                  </td>
                )}
                {isHr && (
                  <td>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      aria-label={`${action}: ${d.file_name}`}
                      onClick={() => onToggle?.(d)}
                    >
                      {action}
                    </button>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
