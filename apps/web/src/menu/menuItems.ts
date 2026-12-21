export type MenuItem = { id: string; name: string; description: string; priceCents: number };

// Static catalogue until the Menu & Restaurant Browsing epic provides a menu API.
export const MENU_ITEMS: MenuItem[] = [
  { id: 'margherita', name: 'Margherita Pizza', description: 'Tomato, mozzarella, basil', priceCents: 1200 },
  { id: 'caesar', name: 'Caesar Salad', description: 'Romaine, parmesan, croutons', priceCents: 850 },
  { id: 'tiramisu', name: 'Tiramisu', description: 'Espresso, mascarpone', priceCents: 600 },
  { id: 'pepperoni', name: 'Pepperoni Pizza', description: 'Tomato, mozzarella, pepperoni', priceCents: 1350 },
  { id: 'water', name: 'Sparkling Water', description: '500 ml bottle', priceCents: 250 },
];
