import { useEffect, useRef, useState } from 'react';
import type { MenuItem } from '../api/menu';
import { formatMoney, missingRequired, unitPriceCents, type Selections } from '../cart/cart';
import styles from './OptionsDrawer.module.css';

type Props = {
  item: MenuItem;
  onClose: () => void;
  onAdd: (item: MenuItem, unitPriceCents: number) => void;
};

function deltaText(cents: number): string {
  if (cents === 0) return 'No change';
  return `${cents > 0 ? '+' : ''}${formatMoney(cents)}`;
}

export default function OptionsDrawer({ item, onClose, onAdd }: Props) {
  const [selections, setSelections] = useState<Selections>({});
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    drawerRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onClose();
      if (e.key !== 'Tab' || !drawerRef.current) return;
      // Keep Tab / Shift+Tab inside the modal drawer.
      const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled])',
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === drawerRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener?.isConnected) opener.focus();
    };
  }, [onClose]);

  const missing = missingRequired(item, selections);
  const price = unitPriceCents(item, Object.values(selections).flatMap((ids) => ids ?? []));

  const choose = (groupId: number, choiceId: number, single: boolean, checked: boolean) =>
    setSelections((prev) => {
      const current = prev[groupId] ?? [];
      if (single) return { ...prev, [groupId]: [choiceId] };
      return {
        ...prev,
        [groupId]: checked ? [...current, choiceId] : current.filter((id) => id !== choiceId),
      };
    });

  const add = () => {
    if (missing.length) return;
    onAdd(item, price);
    onClose();
  };

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <aside
        ref={drawerRef}
        tabIndex={-1}
        className="drawer is-open"
        role="dialog"
        aria-modal="true"
        aria-labelledby="options-title"
      >
        <div className="stack">
          <div className={styles.head}>
            <div className="stack stack-sm">
              <h2 id="options-title">{item.name}</h2>
              <p className="text-muted text-sm">
                {item.description} From {formatMoney(item.price_cents)}.
              </p>
            </div>
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Close
            </button>
          </div>
          <div className="stack">
            {item.option_groups.map((group) => {
              const single = group.kind === 'single';
              return (
                <fieldset key={group.id} className={styles.group}>
                  <legend className={styles.legend}>
                    {group.label}{' '}
                    {group.required ? (
                      <span className="badge badge-warning">Required</span>
                    ) : (
                      <span className="badge">Optional</span>
                    )}
                  </legend>
                  {group.choices.map((choice) => (
                    <label key={choice.id} className={styles.opt}>
                      <input
                        className={single ? 'radio' : 'checkbox'}
                        type={single ? 'radio' : 'checkbox'}
                        name={`group-${group.id}`}
                        value={choice.id}
                        onChange={(e) => choose(group.id, choice.id, single, e.target.checked)}
                      />
                      <span>{choice.label}</span>
                      <span className={styles.delta}>{deltaText(choice.price_delta_cents)}</span>
                    </label>
                  ))}
                </fieldset>
              );
            })}
          </div>
          <div className={`${styles.foot} stack stack-sm`}>
            <p className="field-hint" id="options-hint" role="status">
              {missing.length
                ? `Choose ${missing.map((g) => g.label.toLowerCase()).join(' and ')} to add this item.`
                : 'Ready to add.'}
            </p>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              aria-describedby="options-hint"
              disabled={missing.length > 0}
              onClick={add}
            >
              Add to cart, {formatMoney(price)}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
