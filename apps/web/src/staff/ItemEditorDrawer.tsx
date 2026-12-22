import { useState, type FormEvent } from 'react';
import {
  MenuApiError,
  createItem,
  updateItem,
  type MenuOption,
  type OptionKind,
  type StaffCategory,
  type StaffItem,
} from '../api/menu';
import { Drawer } from '../components/Drawer';
import { Icon } from '../components/Icon';
import { KIND_LABEL } from '../components/OptionList';
import { formatPriceChange, priceChangeError, priceError } from '../lib/money';
import styles from './StaffMenu.module.css';

const KINDS = Object.keys(KIND_LABEL) as OptionKind[];

export function ItemEditorDrawer({
  item,
  categories,
  onClose,
  onSaved,
  onFull,
}: {
  item: StaffItem | null;
  categories: StaffCategory[];
  onClose: () => void;
  onSaved: (message: string) => void;
  onFull: () => void;
}) {
  const [name, setName] = useState(item?.name ?? '');
  const [categoryId, setCategoryId] = useState(item?.category_id ?? categories[0]?.id ?? 0);
  const [price, setPrice] = useState(item?.price ?? '');
  const [soldOut, setSoldOut] = useState(item?.sold_out ?? false);
  const [hidden, setHidden] = useState(item?.hidden ?? false);
  const [options, setOptions] = useState<MenuOption[]>(item?.options ?? []);
  const [kind, setKind] = useState<OptionKind>('size');
  const [delta, setDelta] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState({ name: '', price: '', option: '', form: '' });
  const [saving, setSaving] = useState(false);

  function addOption() {
    const text = label.trim();
    const problem = text ? priceChangeError(delta) : 'Enter a name for the choice, for example Medium, 12 in.';
    setErrors((e) => ({ ...e, option: problem }));
    if (problem) return;
    const change = delta.trim() ? Number(delta).toFixed(2) : '0.00';
    setOptions((list) => [...list, { kind, label: text, price_change: change }]);
    setLabel('');
    setDelta('');
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next = {
      name: name.trim() ? '' : 'Enter an item name, for example Margherita pizza.',
      price: priceError(price),
      option: '',
      form: '',
    };
    setErrors(next);
    if (next.name || next.price) {
      document.getElementById(next.name ? 'f-name' : 'f-price')?.focus();
      return;
    }
    const input = {
      category_id: categoryId,
      name: name.trim(),
      price: Number(price).toFixed(2),
      sold_out: soldOut,
      hidden,
      options,
    };
    setSaving(true);
    try {
      if (item) await updateItem(item.id, input);
      else await createItem(input);
      onSaved(item ? `${input.name} saved` : `${input.name} added`);
    } catch (err) {
      setSaving(false);
      if (err instanceof MenuApiError && err.code === 'menu_full') return onFull();
      setErrors({ ...next, form: 'We couldn’t save the item. Check the details and try again.' });
    }
  }

  return (
    <Drawer titleId="editor-title" onClose={onClose}>
      <form noValidate className="stack" onSubmit={submit}>
        <div className={styles['drawer-head']}>
          <h2 id="editor-title">{item ? 'Edit item' : 'Add item'}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
        <div className="field">
          <label htmlFor="f-name">Name</label>
          <input
            className={`input ${errors.name ? 'is-invalid' : ''}`}
            id="f-name"
            type="text"
            autoComplete="off"
            value={name}
            aria-invalid={!!errors.name}
            aria-describedby="f-name-err"
            onChange={(e) => setName(e.target.value)}
          />
          {errors.name && (
            <p className="field-error" id="f-name-err" role="alert">
              {errors.name}
            </p>
          )}
        </div>
        <div className="field">
          <label htmlFor="f-cat">Category</label>
          <select
            className="select input"
            id="f-cat"
            value={categoryId}
            onChange={(e) => setCategoryId(Number(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-price">Price (USD)</label>
          <input
            className={`input ${errors.price ? 'is-invalid' : ''}`}
            id="f-price"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={price}
            aria-invalid={!!errors.price}
            aria-describedby="f-price-hint f-price-err"
            onChange={(e) => setPrice(e.target.value)}
          />
          <p className="field-hint" id="f-price-hint">
            More than 0.00, with up to 2 decimal places.
          </p>
          {errors.price && (
            <p className="field-error" id="f-price-err" role="alert">
              {errors.price}
            </p>
          )}
        </div>
        <div className="stack stack-sm">
          <label className="check-row">
            <input
              type="checkbox"
              className="switch"
              checked={soldOut}
              onChange={(e) => setSoldOut(e.target.checked)}
            />
            <span>
              Sold out <span className="text-sm text-muted">(customers see it disabled)</span>
            </span>
          </label>
          <label className="check-row">
            <input
              type="checkbox"
              className="switch"
              checked={hidden}
              onChange={(e) => setHidden(e.target.checked)}
            />
            <span>
              Hidden <span className="text-sm text-muted">(customers don&apos;t see it)</span>
            </span>
          </label>
        </div>
        <fieldset className={`stack stack-sm ${styles.options}`}>
          <legend className="field-label">Options</legend>
          <div className="stack stack-sm" aria-live="polite">
            {options.length ? (
              options.map((o, i) => (
                <div className={styles['draft-opt']} key={i}>
                  <span className="badge">{KIND_LABEL[o.kind]}</span>
                  <span className={styles.grow}>{o.label}</span>
                  <span className={styles.price}>{formatPriceChange(o.price_change)}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label={`Remove ${o.label}`}
                    onClick={() => setOptions((list) => list.filter((_, k) => k !== i))}
                  >
                    Remove
                  </button>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">
                No options yet. Add a size, an add-on or a required choice below.
              </p>
            )}
          </div>
          <div className={styles['opt-add']}>
            <div className="field">
              <label htmlFor="o-kind">Type</label>
              <select
                className="select input"
                id="o-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as OptionKind)}
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {KIND_LABEL[k]}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="o-delta">Price change</label>
              <input
                className="input"
                id="o-delta"
                type="text"
                inputMode="decimal"
                placeholder="+1.50"
                autoComplete="off"
                value={delta}
                aria-describedby="o-err"
                onChange={(e) => setDelta(e.target.value)}
              />
            </div>
            <div className={`field ${styles.wide}`}>
              <label htmlFor="o-label">Choice name</label>
              <input
                className="input"
                id="o-label"
                type="text"
                placeholder="Medium, 12 in"
                autoComplete="off"
                value={label}
                aria-describedby="o-err"
                onChange={(e) => setLabel(e.target.value)}
              />
              {errors.option && (
                <p className="field-error" id="o-err" role="alert">
                  {errors.option}
                </p>
              )}
            </div>
            <div className={styles.wide}>
              <button type="button" className="btn btn-secondary" onClick={addOption}>
                <Icon name="plus" />
                Add option
              </button>
            </div>
          </div>
        </fieldset>
        {errors.form && (
          <p className="field-error" role="alert">
            {errors.form}
          </p>
        )}
        <div className={`${styles['drawer-foot']} cluster`}>
          <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
            {saving ? 'Saving' : 'Save item'}
          </button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Drawer>
  );
}
