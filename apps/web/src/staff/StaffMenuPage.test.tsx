import { fireEvent, render, screen, within } from '@testing-library/react';
import StaffMenuPage from './StaffMenuPage';
import type { StaffMenu } from '../api/menu';

const base = (): StaffMenu => ({
  categories: [{ id: 1, name: 'Pizzas', hidden: false, item_count: 1 }],
  items: [
    {
      id: 10,
      category_id: 1,
      name: 'Margherita pizza',
      description: 'Tomato, basil.',
      price: '12.00',
      sold_out: false,
      hidden: false,
      options: [{ kind: 'add_on', label: 'Extra mozzarella', price_change: '1.50' }],
    },
  ],
  total_items: 1,
  item_limit: 500,
  sample_replaced: false,
});

type Failure = { status: number; code: string };

/** A tiny in-memory stand-in for the staff API. */
function fakeApi(menu: StaffMenu, failWith?: Failure, failWrites?: Failure) {
  const calls: { method: string; url: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET';
      const body = init?.body ? JSON.parse(init.body as string) : undefined;
      calls.push({ method, url, body });
      const json = (status: number, data: unknown) =>
        ({ ok: status < 400, status, json: async () => data }) as Response;
      const failure = method === 'GET' ? failWith : (failWith ?? failWrites);
      if (failure) return json(failure.status, { detail: { code: failure.code } });
      if (method === 'GET') return json(200, menu);
      if (url.endsWith('/categories') && method === 'POST') {
        menu.categories.push({ id: 2, name: body.name, hidden: false, item_count: 0 });
      }
      if (/\/items\/10$/.test(url) && method === 'PATCH') Object.assign(menu.items[0], body);
      return json(204, undefined);
    }),
  );
  return calls;
}

const click = (el: HTMLElement) => fireEvent.click(el);
const type = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

afterEach(() => vi.unstubAllGlobals());

describe('StaffMenuPage', () => {
  it('lists the price change beside an option (AC7)', async () => {
    fakeApi(base());
    render(<StaffMenuPage />);
    const row = (await screen.findByText('Margherita pizza')).closest('.menu-row') as HTMLElement;
    expect(within(row).getByText('+$1.50')).toBeInTheDocument();
    expect(screen.getByText('1 of 500 items')).toBeInTheDocument();
  });

  it('shows the added category (AC1)', async () => {
    fakeApi(base());
    render(<StaffMenuPage />);
    await screen.findByText('Margherita pizza');
    click(screen.getAllByRole('button', { name: 'Add category' })[0]);
    type(screen.getByLabelText('Category name'), 'Brunch');
    click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add category' }));
    expect(await screen.findByRole('heading', { name: 'Brunch' })).toBeInTheDocument();
  });

  it('shows Sold out after marking an item sold out (AC8)', async () => {
    fakeApi(base());
    render(<StaffMenuPage />);
    click(await screen.findByRole('button', { name: 'Mark sold out: Margherita pizza' }));
    const row = screen.getByText('Margherita pizza').closest('.menu-row') as HTMLElement;
    expect(await within(row).findByText('Sold out')).toBeInTheDocument();
  });

  it('refuses a customer (AC13)', async () => {
    fakeApi(base(), { status: 403, code: 'staff_only' });
    render(<StaffMenuPage />);
    expect(
      await screen.findByRole('heading', { name: "You can't open menu management" }),
    ).toBeInTheDocument();
  });

  it('shows "Item not added." when the menu is full (AC15)', async () => {
    fakeApi(base(), undefined, { status: 409, code: 'menu_full' });
    render(<StaffMenuPage />);
    click(await screen.findByRole('button', { name: 'Add item' }));
    type(screen.getByLabelText('Name'), 'Soup');
    type(screen.getByLabelText('Price (USD)'), '5.00');
    click(screen.getByRole('button', { name: 'Save item' }));
    expect(await screen.findByText('Item not added.')).toBeInTheDocument();
  });

  it('refuses a price of 0 before sending (AC20)', async () => {
    const calls = fakeApi(base());
    render(<StaffMenuPage />);
    click(await screen.findByRole('button', { name: 'Edit Margherita pizza' }));
    type(screen.getByLabelText('Price (USD)'), '0');
    click(screen.getByRole('button', { name: 'Save item' }));
    expect(
      await screen.findByText('Price must be greater than 0.00. The lowest price is 0.01.'),
    ).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'PATCH')).toBe(false);
  });
});
