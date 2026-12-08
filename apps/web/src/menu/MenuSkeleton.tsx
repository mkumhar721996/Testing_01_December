import styles from './MenuPage.module.css';

const LINE_WIDTHS = ['70%', '100%', '50%'];

export default function MenuSkeleton() {
  return (
    <div className="stack" aria-busy="true">
      <div className={`skeleton ${styles.skelLine}`} style={{ width: '8rem' }} />
      <ul className={styles.grid} aria-label="Loading menu">
        {[0, 1, 2].map((key) => (
          <li key={key} className={`card ${styles.skelCard}`}>
            <div className={`skeleton ${styles.skelPhoto}`} />
            <div>
              {LINE_WIDTHS.map((width) => (
                <div key={width} className={`skeleton ${styles.skelLine}`} style={{ width }} />
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
