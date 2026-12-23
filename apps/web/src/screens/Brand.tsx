import styles from './Auth.module.css';

export default function Brand() {
  return (
    <div className={styles.authBrand}>
      <span className={styles.authMark} aria-hidden="true">
        P
      </span>
      Product
    </div>
  );
}
