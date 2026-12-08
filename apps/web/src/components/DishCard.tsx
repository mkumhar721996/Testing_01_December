import type { MenuSearchResult } from '../api/menuSearch';
import { highlight } from '../lib/highlight';
import styles from './DishCard.module.css';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

type DishCardProps = {
  dish: MenuSearchResult;
  term: string;
};

export default function DishCard({ dish, term }: DishCardProps) {
  const className = [styles.dish, 'card', dish.available ? '' : styles.unavailable]
    .filter(Boolean)
    .join(' ');

  return (
    <li className={className}>
      {dish.photo_url ? (
        <div className={styles.photo}>
          <img src={dish.photo_url} alt={`Photo of ${dish.name}`} loading="lazy" />
        </div>
      ) : (
        <div className={`${styles.photo} ${styles.missing}`}>
          <span>No photo yet</span>
        </div>
      )}
      <div className={styles.body}>
        <div className={styles.top}>
          <h3 className={styles.name}>{highlight(dish.name, term)}</h3>
          <span className={styles.price}>{usd.format(dish.price_cents / 100)}</span>
        </div>
        <p className={styles.desc}>{highlight(dish.description, term)}</p>
        <p className={styles.meta}>
          {dish.category}
          {dish.matched_in === 'description' ? ', matched in description' : ''}
        </p>
        <div className={styles.foot}>
          {dish.available ? (
            <>
              <span className="badge badge-success">Available</span>
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                aria-label={`Add ${dish.name} to order`}
              >
                Add to order
              </button>
            </>
          ) : (
            <>
              <span className="badge badge-danger">Sold out</span>
              <button
                className="btn btn-secondary btn-sm"
                type="button"
                disabled
                aria-label={`Add ${dish.name} to order, unavailable`}
              >
                Add to order
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
