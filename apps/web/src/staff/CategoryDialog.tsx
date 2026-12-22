import { useState, type FormEvent } from 'react';
import { MenuApiError, createCategory, renameCategory, type StaffCategory } from '../api/menu';
import { Modal } from '../components/Modal';
import styles from './StaffMenu.module.css';

export function CategoryDialog({
  category,
  onClose,
  onSaved,
}: {
  category: StaffCategory | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [name, setName] = useState(category?.name ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const action = category ? 'Save name' : 'Add category';

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = name.trim();
    if (!value) return setError('Enter a category name, for example Starters.');
    setSaving(true);
    try {
      if (category) await renameCategory(category.id, value);
      else await createCategory(value);
      onSaved(category ? `Category renamed to ${value}` : `${value} added`);
    } catch (err) {
      setSaving(false);
      setError(
        err instanceof MenuApiError && err.code === 'duplicate_category'
          ? `A category called “${value}” already exists. Choose another name.`
          : 'We couldn’t save the category. Try again.',
      );
    }
  }

  return (
    <Modal
      title={category ? 'Rename category' : 'Add category'}
      titleId="catdlg-title"
      onClose={onClose}
    >
      <form noValidate className="stack" onSubmit={submit}>
        <div className="field">
          <label htmlFor="cat-name">Category name</label>
          <input
            className={`input ${error ? 'is-invalid' : ''}`}
            id="cat-name"
            type="text"
            autoComplete="off"
            value={name}
            aria-describedby="cat-err"
            onChange={(e) => setName(e.target.value)}
          />
          {error && (
            <p className="field-error" id="cat-err" role="alert">
              {error}
            </p>
          )}
        </div>
        <div className={styles['modal-foot']}>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving' : action}
          </button>
        </div>
      </form>
    </Modal>
  );
}
