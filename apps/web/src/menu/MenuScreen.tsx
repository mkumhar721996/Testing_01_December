import { useState, type FormEvent } from 'react';
import CartSummaryLink from '../cart/CartSummaryLink';
import { useCart } from '../cart/CartContext';
import { formatMoney } from '../cart/cartReducer';
import MenuItemCard from './MenuItemCard';
import styles from './MenuScreen.module.css';
import { filterMenu } from './filterMenu';
import { MENU_ITEMS, type MenuItem } from './menuItems';

export default function MenuScreen() {
  const { count, totalCents, addItem, quantityOf } = useCart();
  const [draft, setDraft] = useState('');
  const [query, setQuery] = useState('');
  const [announcement, setAnnouncement] = useState('');

  const items = filterMenu(MENU_ITEMS, query);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setQuery(draft);
  };
  const changeDraft = (value: string) => {
    setDraft(value);
    if (!value) setQuery('');
  };
  const clearSearch = () => {
    setDraft('');
    setQuery('');
  };
  const add = (item: MenuItem) => {
    addItem(item);
    setAnnouncement(
      `${item.name} added. Cart has ${count + 1} items, total ${formatMoney(totalCents + item.priceCents)}`,
    );
  };

  return (
    <main className={styles['page-wrap']}>
      <div className="page-header">
        <h1 className="page-title">Menu</h1>
        <CartSummaryLink />
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <form className={styles['search-row']} role="search" onSubmit={submit}>
        <input
          className="input"
          type="search"
          placeholder="Search the menu"
          aria-label="Search the menu"
          autoComplete="off"
          value={draft}
          onChange={(e) => changeDraft(e.target.value)}
        />
        <button className="btn btn-lg" type="submit">
          Search
        </button>
        {query && (
          <button className="btn btn-ghost btn-lg" type="button" onClick={clearSearch}>
            Clear
          </button>
        )}
      </form>

      {items.length === 0 ? (
        <div className={styles['no-results']} role="status">
          <h2>No items match your search</h2>
          <p>Nothing on the menu matches "{query.trim()}". Clear the search to see every dish.</p>
          <button type="button" className="btn btn-primary btn-lg" onClick={clearSearch}>
            Clear search
          </button>
        </div>
      ) : (
        <div className={`grid grid-3`}>
          {items.map((item) => (
            <MenuItemCard key={item.id} item={item} quantity={quantityOf(item.id)} onAdd={add} />
          ))}
        </div>
      )}
    </main>
  );
}
