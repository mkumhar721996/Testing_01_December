import { useCallback, useEffect, useState } from 'react';
import {
  MenuApiError,
  PAGE_SIZE,
  deleteCategory,
  deleteItem,
  fetchStaffMenu,
  replaceSampleMenu,
  setCategoryHidden,
  updateItem,
  type StaffCategory,
  type StaffItem,
  type StaffMenu,
} from '../api/menu';
import { Icon } from '../components/Icon';
import { navigate } from '../navigate';
import { CategoryDialog } from './CategoryDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemEditorDrawer } from './ItemEditorDrawer';
import { MenuRow, type RowAction } from './MenuRow';
import styles from './StaffMenu.module.css';

type Status = 'loading' | 'ready' | 'error' | 'refused';
type Dialog =
  | { type: 'category'; category: StaffCategory | null }
  | { type: 'item'; item: StaffItem | null }
  | { type: 'delete-item'; item: StaffItem }
  | { type: 'delete-category'; category: StaffCategory }
  | { type: 'replace' }
  | null;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function StaffMenuPage() {
  const [status, setStatus] = useState<Status>('loading');
  const [menu, setMenu] = useState<StaffMenu | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [full, setFull] = useState(false);
  const [failure, setFailure] = useState('');
  const [toast, setToast] = useState('');

  const load = useCallback(async (count = PAGE_SIZE) => {
    try {
      setMenu(await fetchStaffMenu(count));
      setStatus('ready');
    } catch (err) {
      const refused = err instanceof MenuApiError && (err.status === 401 || err.status === 403);
      setStatus(refused ? 'refused' : 'error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const reload = () => load(menu?.items.length ?? PAGE_SIZE);

  async function saved(message: string) {
    setDialog(null);
    setFull(false);
    setToast(message);
    await reload();
  }

  async function run(change: () => Promise<unknown>, message: string) {
    setFailure('');
    setDialog(null);
    try {
      await change();
      setToast(message);
    } catch {
      setFailure('We couldn’t save that change. Nothing was changed. Try again.');
    }
    await reload();
  }

  function onRowAction(action: RowAction, item: StaffItem) {
    if (action === 'edit') setDialog({ type: 'item', item });
    else if (action === 'delete') setDialog({ type: 'delete-item', item });
    else if (action === 'sold') {
      const next = !item.sold_out;
      void run(
        () => updateItem(item.id, { sold_out: next }),
        `${item.name} ${next ? 'marked sold out' : 'marked available'}`,
      );
    } else {
      const next = !item.hidden;
      void run(
        () => updateItem(item.id, { hidden: next }),
        `${item.name} ${next ? 'hidden from customers' : 'shown to customers'}`,
      );
    }
  }

  function addItem() {
    if (menu && menu.total_items >= menu.item_limit) setFull(true);
    else setDialog({ type: 'item', item: null });
  }

  function header() {
    return (
      <div className="page-header">
        <div className="page-title">
          <h1>Menu management</h1>
          <p className="text-muted">Changes show on the customer menu as soon as you save them.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>
            View as customer
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setDialog({ type: 'category', category: null })}
          >
            <Icon name="plus" />
            Add category
          </button>
        </div>
      </div>
    );
  }

  if (status === 'refused') {
    return (
      <div className={`page ${styles['page-pad']}`}>
        <div className="empty-state card" role="alert">
          <h3>You can&apos;t open menu management</h3>
          <p>
            This area is for staff. You are signed in as a customer, so the menu is read-only for
            you. Ask a staff member if something on the menu looks wrong.
          </p>
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>
            Go to the menu
          </button>
        </div>
      </div>
    );
  }

  let body;
  if (status === 'loading') {
    body = (
      <div className="stack" aria-busy="true">
        <p role="status" className="sr-only">
          Loading menu
        </p>
        <span className={`skeleton ${styles['skeleton-title']}`} />
        <div className="card card-flush">
          {[0, 1, 2].map((i) => (
            <div className={styles['menu-row']} key={i}>
              <div className="stack stack-sm">
                <span className={`skeleton ${styles['skeleton-line']}`} />
                <span className={`skeleton ${styles['skeleton-wide']}`} />
              </div>
              <span className={`skeleton ${styles['skeleton-title']}`} />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (status === 'error' || !menu) {
    body = (
      <div className="alert alert-danger" role="alert">
        <Icon name="flag" />
        <div className="stack stack-sm">
          <strong>We couldn&apos;t load the menu</strong>
          <p>Nothing was changed. Check your connection and try again.</p>
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setStatus('loading');
                void load();
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </div>
    );
  } else if (!menu.categories.length) {
    body = (
      <div className="empty-state card">
        <h3>No categories yet</h3>
        <p>
          Customers see an empty menu until you add a category and its first items.
        </p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setDialog({ type: 'category', category: null })}
        >
          <Icon name="plus" />
          Add category
        </button>
      </div>
    );
  } else {
    const isFull = menu.total_items >= menu.item_limit;
    body = (
      <div className="stack">
        {!menu.sample_replaced && (
          <div className="alert alert-info" role="status">
            <Icon name="flag" />
            <div className="stack stack-sm">
              <strong>Customers are seeing the starting sample menu.</strong>
              <p>Replace it when you are ready to publish your own categories and items.</p>
              <div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setDialog({ type: 'replace' })}
                >
                  Replace sample menu
                </button>
              </div>
            </div>
          </div>
        )}
        <div className="toolbar">
          <span className={styles.counter} role="status">
            {menu.total_items} of {menu.item_limit} items
          </span>
          {isFull && <span className="badge badge-warning">Menu is full</span>}
          <span className="text-sm text-muted">
            Hidden and sold-out items count toward the limit.
          </span>
          <span className="toolbar-spacer" />
          <button type="button" className="btn btn-primary" onClick={addItem}>
            <Icon name="plus" />
            Add item
          </button>
        </div>
        {full && (
          <div className="alert alert-danger" role="alert">
            <Icon name="flag" />
            <div>
              <strong>Item not added.</strong> The menu already holds {menu.item_limit} items,
              hidden and sold-out ones included. Delete an item you no longer sell, then add this
              one.
            </div>
          </div>
        )}
        {failure && (
          <div className="alert alert-danger" role="alert">
            <Icon name="flag" />
            <div>{failure}</div>
          </div>
        )}
        <div className="stack stack-lg">
          {menu.categories.map((c) => {
            const items = menu.items.filter((i) => i.category_id === c.id);
            return (
              <section key={c.id} className="stack stack-sm" aria-labelledby={`sh-${c.id}`}>
                <div className={styles['section-head']}>
                  <h2 id={`sh-${c.id}`}>{c.name}</h2>
                  {c.hidden && <span className="badge badge-warning">Hidden from customers</span>}
                  <span className="text-sm text-muted">{plural(c.item_count, 'item')}</span>
                  <span className="toolbar-spacer" />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    aria-label={`Rename category ${c.name}`}
                    onClick={() => setDialog({ type: 'category', category: c })}
                  >
                    Rename
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    aria-label={`${c.hidden ? 'Show' : 'Hide'} category ${c.name}`}
                    onClick={() =>
                      void run(
                        () => setCategoryHidden(c.id, !c.hidden),
                        `${c.name} ${c.hidden ? 'shown to customers' : 'hidden from customers'}`,
                      )
                    }
                  >
                    {c.hidden ? 'Show' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label={`Delete category ${c.name}`}
                    onClick={() => setDialog({ type: 'delete-category', category: c })}
                  >
                    <Icon name="trash" />
                    Delete
                  </button>
                </div>
                <div className="card card-flush">
                  {c.item_count > 0 && items.length === 0 ? (
                    <div className={styles['menu-row']}>
                      <p className="text-muted">Use Load more below to see the items in this category.</p>
                    </div>
                  ) : c.item_count === 0 ? (
                    <div className={styles['menu-row']}>
                      <p className="text-muted">
                        No items in this category yet. Use Add item to put the first one here.
                      </p>
                    </div>
                  ) : (
                    items.map((i) => <MenuRow key={i.id} item={i} onAction={onRowAction} />)
                  )}
                </div>
              </section>
            );
          })}
        </div>
        <p className="text-sm text-muted">
          Showing {menu.items.length} of {menu.total_items} items.
        </p>
        {menu.items.length < menu.total_items && (
          <div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void load(menu.items.length + PAGE_SIZE)}
            >
              Load more
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`page ${styles['page-pad']}`}>
      {header()}
      {body}
      {dialog?.type === 'category' && (
        <CategoryDialog
          category={dialog.category}
          onClose={() => setDialog(null)}
          onSaved={(m) => void saved(m)}
        />
      )}
      {dialog?.type === 'item' && menu && (
        <ItemEditorDrawer
          item={dialog.item}
          categories={menu.categories}
          onClose={() => setDialog(null)}
          onSaved={(m) => void saved(m)}
          onFull={() => {
            setDialog(null);
            setFull(true);
            void reload();
          }}
        />
      )}
      {dialog?.type === 'delete-item' && (
        <ConfirmDialog
          title={`Delete “${dialog.item.name}”?`}
          body={`Deleting it removes it from the menu and from any customer’s cart. Customers no longer see it.`}
          confirmLabel="Delete item"
          onClose={() => setDialog(null)}
          onConfirm={() => void run(() => deleteItem(dialog.item.id), `${dialog.item.name} deleted`)}
        />
      )}
      {dialog?.type === 'delete-category' &&
        (dialog.category.item_count > 0 ? (
          <ConfirmDialog
            title={`Can’t delete “${dialog.category.name}”`}
            body={`It still holds ${plural(dialog.category.item_count, 'item')}. Move or delete those items first, then delete the category.`}
            onClose={() => setDialog(null)}
          />
        ) : (
          <ConfirmDialog
            title={`Delete category “${dialog.category.name}”?`}
            body="It holds no items. The category is removed from the menu."
            confirmLabel="Delete category"
            onClose={() => setDialog(null)}
            onConfirm={() =>
              void run(() => deleteCategory(dialog.category.id), `${dialog.category.name} deleted`)
            }
          />
        ))}
      {dialog?.type === 'replace' && (
        <ConfirmDialog
          title="Replace the sample menu?"
          body="The sample categories and items are removed, and any cart holding a sample item loses it. Customers then see only the categories and items you add."
          confirmLabel="Replace sample menu"
          cancelLabel="Keep sample menu"
          onClose={() => setDialog(null)}
          onConfirm={() => void run(replaceSampleMenu, 'Sample menu replaced')}
        />
      )}
      <div role="status" className={toast ? 'toast' : undefined}>
        {toast && <span>{toast}</span>}
      </div>
    </div>
  );
}
