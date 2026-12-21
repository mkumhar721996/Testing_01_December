import { filterMenu } from './filterMenu';
import { MENU_ITEMS } from './menuItems';

describe('filterMenu', () => {
  it('returns nothing when no item matches (AC6)', () => {
    expect(filterMenu(MENU_ITEMS, 'zzz')).toEqual([]);
  });

  it('matches case-insensitively and ignores surrounding spaces', () => {
    expect(filterMenu(MENU_ITEMS, '  PIZZA ')).toHaveLength(2);
  });

  it('returns the full menu for an empty query (AC3)', () => {
    expect(filterMenu(MENU_ITEMS, '')).toEqual(MENU_ITEMS);
  });
});
