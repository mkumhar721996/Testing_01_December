import { useCallback, useEffect, useState } from 'react';
import {
  fetchCategories,
  fetchMenuItems,
  type CategoryFilter,
  type MenuCategory,
  type MenuItem,
} from './menuApi';

export function useMenuSearch() {
  const [term, setTerm] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const loadCategories = categories.length ? Promise.resolve(categories) : fetchCategories();
    Promise.all([loadCategories, fetchMenuItems(category, term)])
      .then(([cats, found]) => {
        if (!current) return;
        setCategories(cats);
        setItems(found);
        setFailed(false);
        setLoaded(true);
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
    // `categories` is read only to skip refetching it once loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, category, attempt]);

  const clear = useCallback(() => {
    setTerm('');
    setCategory('all');
  }, []);
  const retry = useCallback(() => {
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const state: 'loading' | 'error' | 'ready' = failed ? 'error' : loaded ? 'ready' : 'loading';
  return { term, category, categories, setTerm, setCategory, clear, state, items, retry };
}
