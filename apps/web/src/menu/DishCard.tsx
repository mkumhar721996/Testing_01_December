import { formatPrice } from './format';
import PhotoBox from './PhotoBox';
import styles from './MenuPage.module.css';
import type { MenuItem } from './types';

interface DishCardProps {
  item: MenuItem;
  currency: string;
}

export default function DishCard({ item, currency }: DishCardProps) {
  const { name, available } = item;
  return (
    <li className={`card ${styles.dish} ${available ? '' : styles.unavailable}`}>
      <PhotoBox name={name} photoUrl={item.photo_url} />
      <div className={styles.dishBody}>
        <div className={styles.dishTop}>
          <h3 className={styles.dishName}>{name}</h3>
          <span className={styles.dishPrice}>{formatPrice(item.price_cents, currency)}</span>
        </div>
        <p className={styles.dishDesc}>{item.description}</p>
        <div className={styles.dishFoot}>
          {available ? (
            <span className="badge badge-success">Available</span>
          ) : (
            <span className="badge badge-danger">Sold out</span>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={!available}
            aria-label={available ? `Add ${name} to order` : `Add ${name} to order, unavailable`}
          >
            Add to order
          </button>
        </div>
      </div>
    </li>
  );
}
