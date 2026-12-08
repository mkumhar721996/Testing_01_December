import { useState } from 'react';
import styles from './MenuPage.module.css';

interface PhotoBoxProps {
  name: string;
  photoUrl: string | null;
}

export default function PhotoBox({ name, photoUrl }: PhotoBoxProps) {
  const [failed, setFailed] = useState(false);

  if (!photoUrl || failed) {
    return (
      <div className={`${styles.photo} ${styles.photoMissing}`}>
        <span>No photo yet</span>
      </div>
    );
  }
  return (
    <div className={styles.photo}>
      <img
        className={styles.photoImg}
        src={photoUrl}
        alt={`Photo of ${name}`}
        loading="lazy"
        onError={() => setFailed(true)}
      />
    </div>
  );
}
