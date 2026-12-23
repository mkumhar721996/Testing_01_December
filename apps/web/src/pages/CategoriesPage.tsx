import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  ApiError,
  createCategory,
  listCategories,
  removeCategory,
  renameCategory,
} from '../api/categories';
import type { CategoryChild, CategoryNode } from '../api/categories';
import Icon from '../components/Icon';
import styles from './CategoriesPage.module.css';

type FormMode = { kind: 'parent' } | { kind: 'sub'; parent: CategoryNode } | { kind: 'rename'; target: CategoryChild };
type Target = { item: CategoryChild; parent: CategoryNode | null };
type View = 'loading' | 'ready' | 'error' | 'forbidden';

const NAME_HINT = 'Names must be unique within the same parent.';
const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
const subCount = (n: number) => plural(n, 'sub-category', 'sub-categories');
const productCount = (n: number) => plural(n, 'product', 'products');

export default function CategoriesPage() {
  const [view, setView] = useState<View>('loading');
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [form, setForm] = useState<FormMode | null>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async () => {
    try {
      setTree(await listCategories());
      setView('ready');
    } catch (error) {
      setView(isForbidden(error) ? 'forbidden' : 'error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (form) inputRef.current?.focus();
  }, [form]);

  function retry() {
    setView('loading');
    void load();
  }

  function openForm(mode: FormMode) {
    setRefusal(null);
    setToast(null);
    setNameError(null);
    setName(mode.kind === 'rename' ? mode.target.name : '');
    setForm(mode);
  }

  function addSub(parent: CategoryNode) {
    openForm({ kind: 'sub', parent });
  }

  function addSubUnderSub(parent: CategoryNode) {
    setRefusal(
      `Sub-categories can’t have their own sub-categories. Add a new one under “${parent.name}” instead; categories go two levels deep.`,
    );
  }

  function askRemove(target: Target) {
    setToast(null);
    const { item } = target;
    const subs = 'children' in item ? (item as CategoryNode).children.length : 0;
    if (subs || item.product_count) {
      const why = [subs ? subCount(subs) : '', item.product_count ? productCount(item.product_count) : '']
        .filter(Boolean)
        .join(' and ');
      refuseRemoval(item.name, why);
      return;
    }
    setRefusal(null);
    setRemoving(target);
  }

  function refuseRemoval(itemName: string, why: string) {
    setRefusal(
      `“${itemName}” wasn’t removed because it still has ${why}. Remove its sub-categories and move its products to another category in product management, then try again.`,
    );
  }

  async function submitForm(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    const value = name.trim();
    if (!value) {
      setNameError('Enter a name for the category.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      if (form.kind === 'rename') await renameCategory(form.target.id, value);
      else await createCategory(value, form.kind === 'sub' ? form.parent.id : undefined);
      setForm(null);
      setToast(form.kind === 'rename' ? `Renamed to “${value}”` : `Created “${value}”`);
      await load();
    } catch (error) {
      if (isForbidden(error)) {
        setForm(null);
        setView('forbidden');
      } else if (error instanceof ApiError && error.code === 'name_taken') {
        setNameError(`“${value}” is already used at this level. Choose a different name.`);
        inputRef.current?.focus();
      } else if (error instanceof ApiError && error.code === 'name_required') {
        setNameError('Enter a name for the category.');
      } else {
        setNameError('We couldn’t save this category. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function confirmRemove() {
    if (!removing || busy) return;
    const { item } = removing;
    setBusy(true);
    try {
      await removeCategory(item.id);
      setRemoving(null);
      setToast(`Removed “${item.name}”`);
      await load();
      headingRef.current?.focus();
    } catch (error) {
      setRemoving(null);
      if (isForbidden(error)) setView('forbidden');
      else if (error instanceof ApiError && (error.code === 'has_children' || error.code === 'has_products'))
        refuseRemoval(item.name, 'sub-categories or products');
      else setRefusal(`We couldn’t remove “${item.name}”. Try again.`);
    } finally {
      setBusy(false);
    }
  }

  const newCategoryButton = (
    <button type="button" className="btn btn-primary" onClick={() => openForm({ kind: 'parent' })}>
      <Icon name="plus" />
      New category
    </button>
  );

  return (
    <div className="page stack-lg">
      <div className="page-header">
        <div className="stack stack-sm">
          <h2 className="page-title">Categories</h2>
          <p className={`field-hint ${styles.hint}`}>
            Organise the catalog into categories and sub-categories. Products are assigned to a
            category in product management.
          </p>
        </div>
        {view === 'ready' && tree.length > 0 && newCategoryButton}
      </div>

      <div className="page-body stack">
        {refusal && (
          <div className="alert alert-danger" role="alert">
            {refusal}
          </div>
        )}

        {view === 'loading' && (
          <div className="card card-flush" role="status" aria-busy="true" aria-label="Loading categories">
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className={`skeleton ${styles.skelRow}`} />
            ))}
          </div>
        )}

        {view === 'error' && (
          <div className="alert alert-danger" role="alert">
            <div className="stack stack-sm">
              <strong>We couldn't load your categories</strong>
              <span>The connection dropped before the list arrived. Your categories are unchanged.</span>
              <span>
                <button type="button" className="btn btn-secondary" onClick={retry}>
                  Retry
                </button>
              </span>
            </div>
          </div>
        )}

        {view === 'forbidden' && (
          <div className="alert alert-danger" role="alert">
            You need an admin account to manage categories. Sign in with an admin account and try again.
          </div>
        )}

        {view === 'ready' && tree.length === 0 && (
          <div className="card">
            <div className="empty-state">
              <h3>No categories yet</h3>
              <p>
                Categories group your products so shoppers can browse them. Start with a parent
                category such as Clothing.
              </p>
              {newCategoryButton}
            </div>
          </div>
        )}

        {view === 'ready' && tree.length > 0 && (
          <section className="card card-flush" aria-labelledby="list-h">
            <div className={`toolbar ${styles.listToolbar}`}>
              <h3 id="list-h" className="field-label" tabIndex={-1} ref={headingRef}>
                All categories
              </h3>
              <span className="toolbar-spacer" />
              <span className={`badge badge-primary ${styles.count}`} role="status">
                {tree.length === 1 ? '1 parent category' : `${tree.length} parent categories`}
              </span>
            </div>
            <ul className={styles.list}>
              {tree.map((parent) => (
                <ParentRows
                  key={parent.id}
                  parent={parent}
                  onAddSub={() => addSub(parent)}
                  onAddSubUnderSub={() => addSubUnderSub(parent)}
                  onRename={(target) => openForm({ kind: 'rename', target })}
                  onRemove={askRemove}
                />
              ))}
            </ul>
          </section>
        )}
      </div>

      {form && (
        <>
          <div className="backdrop" onClick={() => setForm(null)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="cat-modal-h">
            <form className={styles.modalBox} onSubmit={submitForm} noValidate>
              <h3 id="cat-modal-h">{formTitle(form)}</h3>
              <div className="field">
                <label htmlFor="cat-name-input">Name</label>
                <input
                  ref={inputRef}
                  id="cat-name-input"
                  className={`input${nameError ? ' is-invalid' : ''}`}
                  type="text"
                  autoComplete="off"
                  value={name}
                  aria-invalid={nameError ? true : undefined}
                  aria-describedby="cat-name-msg"
                  onChange={(event) => {
                    setName(event.target.value);
                    setNameError(null);
                  }}
                />
                <span
                  id="cat-name-msg"
                  className={nameError ? 'field-error' : 'field-hint'}
                  role={nameError ? 'alert' : undefined}
                >
                  {nameError ?? NAME_HINT}
                </span>
              </div>
              <div className={styles.modalActions}>
                <button type="button" className="btn btn-secondary" onClick={() => setForm(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {formSubmit(form)}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {removing && (
        <>
          <div className="backdrop" onClick={() => setRemoving(null)} />
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="rm-h">
            <div className={styles.modalBox}>
              <h3 id="rm-h">{removing.parent ? 'Remove sub-category' : 'Remove category'}</h3>
              <p>
                Remove {removing.parent ? 'sub-category' : 'category'} “{removing.item.name}”? It has no
                products{removing.parent ? '' : ' or sub-categories'}, so nothing else changes.
              </p>
              <div className={styles.modalActions}>
                <button type="button" className="btn btn-secondary" onClick={() => setRemoving(null)}>
                  Keep category
                </button>
                <button type="button" className="btn btn-danger" disabled={busy} onClick={confirmRemove}>
                  {removing.parent ? 'Remove sub-category' : 'Remove category'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {toast && (
        <div className={`alert alert-success ${styles.toast}`} role="status">
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

function isForbidden(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function formTitle(form: FormMode) {
  if (form.kind === 'parent') return 'New category';
  if (form.kind === 'sub') return `New sub-category in ${form.parent.name}`;
  return `Rename ${form.target.name}`;
}

function formSubmit(form: FormMode) {
  if (form.kind === 'parent') return 'Create category';
  if (form.kind === 'sub') return 'Create sub-category';
  return 'Save name';
}

type RowProps = {
  parent: CategoryNode;
  onAddSub: () => void;
  onAddSubUnderSub: () => void;
  onRename: (target: CategoryChild) => void;
  onRemove: (target: Target) => void;
};

function ParentRows({ parent, onAddSub, onAddSubUnderSub, onRename, onRemove }: RowProps) {
  return (
    <>
      <li className={styles.catRow}>
        <span className={styles.catName}>{parent.name}</span>
        <span className={styles.catMeta}>
          {subCount(parent.children.length)}, {productCount(parent.product_count)}
        </span>
        <div className={styles.catActions}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label={`Add sub-category under ${parent.name}`}
            onClick={onAddSub}
          >
            Add sub-category
          </button>
          <RowButtons item={parent} onRename={onRename} onRemove={() => onRemove({ item: parent, parent: null })} />
        </div>
      </li>
      {parent.children.map((child) => (
        <li key={child.id} className={`${styles.catRow} ${styles['is-sub']}`}>
          <span className={styles.catName}>{child.name}</span>
          <span className={styles.catMeta}>{productCount(child.product_count)}</span>
          <div className={styles.catActions}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              aria-disabled="true"
              aria-label={`Add sub-category under ${child.name} (not available)`}
              onClick={onAddSubUnderSub}
            >
              Add sub-category
            </button>
            <RowButtons item={child} onRename={onRename} onRemove={() => onRemove({ item: child, parent })} />
          </div>
        </li>
      ))}
    </>
  );
}

function RowButtons({
  item,
  onRename,
  onRemove,
}: {
  item: CategoryChild;
  onRename: (target: CategoryChild) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        aria-label={`Rename ${item.name}`}
        onClick={() => onRename(item)}
      >
        Rename
      </button>
      <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remove ${item.name}`} onClick={onRemove}>
        <Icon name="trash" />
        Remove
      </button>
    </>
  );
}
