import { useRef, useState } from 'react';
import styles from './ItemDetail.module.css';
import { computeTotalCents, formatMoney } from './price';
import type { ItemDetail as ItemDetailData } from './types';

type Props = { item: ItemDetailData; onAddToOrder?: () => void };

function toggle(ids: number[], id: number): number[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

// Only relative paths and http(s) URLs are shown as the item photo.
function isSafePhotoUrl(url: string | null): url is string {
  return url !== null && (/^https?:\/\//i.test(url) || (url.startsWith('/') && !url.startsWith('//')));
}

export default function ItemDetail({ item, onAddToOrder }: Props) {
  const [sizeId, setSizeId] = useState<number | null>(null);
  const [addonIds, setAddonIds] = useState<number[]>([]);
  const [removalIds, setRemovalIds] = useState<number[]>([]);
  const [sizeError, setSizeError] = useState(false);
  const firstSize = useRef<HTMLInputElement>(null);

  const money = (cents: number) => formatMoney(cents, item.currency);
  const total = computeTotalCents(item, sizeId, addonIds);
  const size = item.sizes.find((s) => s.id === sizeId);
  const chosenAddons = item.addons.filter((a) => addonIds.includes(a.id));
  const breakdown = size
    ? [`${size.name} ${money(size.price_cents)}`, ...chosenAddons.map((a) => `${a.name} +${money(a.price_cents)}`)].join(', ')
    : item.sizes.length > 0
      ? 'Base price. Choose a size to see its price.'
      : 'Base price.';

  function handleAdd() {
    if (item.sizes.length > 0 && sizeId === null) {
      setSizeError(true);
      firstSize.current?.focus();
      return;
    }
    onAddToOrder?.();
  }

  return (
    <div className={styles.detail}>
      <div className={styles.media}>
        <h1 className={styles.title}>{item.name}</h1>
        <p className={styles.cat}>{item.category}</p>
        {isSafePhotoUrl(item.photo_url) ? (
          <div className={styles.photo}>
            <img className={styles.photoImg} src={item.photo_url} alt={`Photo of ${item.name}`} />
          </div>
        ) : (
          <div className={`${styles.photo} ${styles.photoEmpty}`}>No photo yet</div>
        )}
        <p className={styles.desc}>{item.description}</p>
        <div className={styles.avail}>
          {item.available ? (
            <span className="badge badge-success">Available</span>
          ) : (
            <>
              <span className="badge badge-danger">Sold out</span>
              <p className={styles.availNote}>
                Sold out right now. You can look at the options, but this dish can't be ordered.
              </p>
            </>
          )}
        </div>
      </div>

      <div className={styles.opts}>
        {item.sizes.length > 0 && (
          <fieldset
            className={`${styles.group} ${sizeError ? styles.groupError : ''}`}
            aria-describedby="size-help"
          >
            <legend>Size</legend>
            <div className={styles.head}>
              <span className="badge badge-warning">Required</span>
              <p id="size-help" className={styles.help}>
                Choose one. Each size has its own price.
              </p>
            </div>
            {item.sizes.map((s, i) => (
              <label key={s.id} className={styles.row}>
                <input
                  ref={i === 0 ? firstSize : undefined}
                  type="radio"
                  name="size"
                  required
                  checked={sizeId === s.id}
                  onChange={() => {
                    setSizeId(s.id);
                    setSizeError(false);
                  }}
                />
                <span className={styles.optName}>{s.name}</span>
                <span className={styles.optPrice}>{money(s.price_cents)}</span>
              </label>
            ))}
            {sizeError && <p className="field-error">Choose a size to continue.</p>}
          </fieldset>
        )}

        {item.addons.length > 0 && (
          <fieldset className={styles.group}>
            <legend>Add-ons</legend>
            {item.addons.map((a) => (
              <label key={a.id} className={styles.row}>
                <input
                  type="checkbox"
                  checked={addonIds.includes(a.id)}
                  onChange={() => setAddonIds(toggle(addonIds, a.id))}
                />
                <span className={styles.optName}>{a.name}</span>
                <span className={styles.optPrice}>+{money(a.price_cents)}</span>
              </label>
            ))}
          </fieldset>
        )}

        {item.removals.length > 0 && (
          <fieldset className={styles.group}>
            <legend>Removals</legend>
            {item.removals.map((r) => (
              <label key={r.id} className={styles.row}>
                <input
                  type="checkbox"
                  checked={removalIds.includes(r.id)}
                  onChange={() => setRemovalIds(toggle(removalIds, r.id))}
                />
                <span className={styles.optName}>{r.name}</span>
                <span className={styles.optPrice}>No change</span>
              </label>
            ))}
          </fieldset>
        )}

        <div className={`card ${styles.priceBox}`}>
          <div className={styles.priceLine}>
            <span id="price-label" className={styles.priceLabel}>
              Price
            </span>
            <span
              className={styles.priceNow}
              role="status"
              aria-live="polite"
              aria-labelledby="price-label"
            >
              {money(total)}
            </span>
          </div>
          <p className={styles.priceBreak}>{breakdown}</p>
          <div className={styles.actions}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!item.available}
              aria-label={item.available ? undefined : 'Add to order, unavailable'}
              onClick={handleAdd}
            >
              Add to order
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
