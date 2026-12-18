import type { SkippedRow } from '../api/employeeImports';
import styles from './ImportReportTable.module.css';

type Props = {
  rows: SkippedRow[];
  onDownload: () => void;
};

export default function ImportReportTable({ rows, onDownload }: Props) {
  return (
    <section className="stack" aria-labelledby="skipped-heading">
      <div className="toolbar">
        <h2 className={styles.sectionTitle} id="skipped-heading">
          Skipped rows ({rows.length})
        </h2>
        <button type="button" className="btn btn-secondary" onClick={onDownload}>
          Download report
        </button>
      </div>
      <div className="table-wrap">
        <table className={`table ${styles.table}`}>
          <caption className={`field-hint ${styles.caption}`}>
            Row numbers match your file, counting the header as row 1.
          </caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Name</th>
              <th scope="col">Work email</th>
              <th scope="col">Result</th>
              <th scope="col" className={styles.wrap}>
                Reason
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.row}>
                <td className="num">{r.row}</td>
                <td>{r.name ? r.name : <span className="field-hint">Empty</span>}</td>
                <td className={styles.mono}>{r.email}</td>
                <td>
                  <span className={`badge ${r.kind === 'duplicate' ? 'badge-warning' : 'badge-danger'}`}>
                    {r.kind === 'duplicate' ? 'Duplicate' : 'Invalid'}
                  </span>
                </td>
                <td className={styles.wrap}>{r.reason}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
