import type { StaffItem } from '../api/menu';
import { Icon } from '../components/Icon';
import { OptionList } from '../components/OptionList';
import { formatMoney } from '../lib/money';
import styles from './StaffMenu.module.css';

export type RowAction = 'edit' | 'sold' | 'hide' | 'delete';

export function MenuRow({
  item,
  onAction,
}: {
  item: StaffItem;
  onAction: (action: RowAction, item: StaffItem) => void;
}) {
  const { name } = item;
  return (
    <div className={`${styles['menu-row']} ${item.sold_out ? styles['is-soldout'] : ''}`}>
      <div className={styles['item-text']}>
        <div className="cluster">
          <span className={styles['menu-item-name']}>{name}</span>
          {item.hidden && <span className="badge badge-warning">Hidden from customers</span>}
          {item.sold_out && <span className="badge badge-danger">Sold out</span>}
        </div>
        <span className={styles['menu-item-desc']}>{item.description}</span>
        <OptionList
          itemName={name}
          options={item.options}
          listClass={styles['opt-list']}
          deltaClass={styles.delta}
        />
      </div>
      <div className={styles['row-side']}>
        <span className={styles.price}>{formatMoney(item.price)}</span>
        <div className={styles['row-actions']}>
          <button
            type="button"
            className="btn btn-secondary"
            aria-label={`Edit ${name}`}
            onClick={() => onAction('edit', item)}
          >
            Edit
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-label={item.sold_out ? `Mark available: ${name}` : `Mark sold out: ${name}`}
            onClick={() => onAction('sold', item)}
          >
            {item.sold_out ? 'Mark available' : 'Mark sold out'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            aria-label={`${item.hidden ? 'Show' : 'Hide'} ${name}`}
            onClick={() => onAction('hide', item)}
          >
            {item.hidden ? 'Show' : 'Hide'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            aria-label={`Delete ${name}`}
            onClick={() => onAction('delete', item)}
          >
            <Icon name="trash" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
