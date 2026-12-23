import { act, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import CategoriesPage from './CategoriesPage';

type Child = { id: number; name: string; product_count: number };
type Node = Child & { children: Child[] };

// @testing-library/user-event is not a dependency; fireEvent covers what these tests need.
const userEvent = {
  click: async (el: Element) => {
    await act(async () => {
      fireEvent.click(el);
    });
  },
  type: async (el: Element, text: string) => {
    await act(async () => {
      fireEvent.change(el, { target: { value: (el as HTMLInputElement).value + text } });
    });
  },
  clear: async (el: Element) => {
    await act(async () => {
      fireEvent.change(el, { target: { value: '' } });
    });
  },
};

const json = (status: number, body?: unknown) =>
  Promise.resolve(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  );

function stubApi(tree: Node[], overrides: (m: string, url: string, body: any) => Promise<Response> | null = () => null) {
  const calls: { method: string; url: string; body: any }[] = [];
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, url, body });
    const custom = overrides(method, url, body);
    if (custom) return custom;
    if (method === 'GET') return json(200, tree);
    if (method === 'POST') {
      const id = 100 + calls.length;
      if (body.parent_id) {
        tree.find((p) => p.id === body.parent_id)!.children.push({ id, name: body.name, product_count: 0 });
      } else {
        tree.push({ id, name: body.name, product_count: 0, children: [] });
      }
      return json(201, { id, name: body.name, parent_id: body.parent_id ?? null });
    }
    const id = Number(url.split('/').pop());
    if (method === 'PATCH') {
      for (const p of tree) {
        if (p.id === id) p.name = body.name;
        p.children.forEach((c) => c.id === id && (c.name = body.name));
      }
      return json(200, { id, name: body.name, parent_id: null });
    }
    if (method === 'DELETE') {
      const i = tree.findIndex((p) => p.id === id);
      if (i >= 0) tree.splice(i, 1);
      tree.forEach((p) => (p.children = p.children.filter((c) => c.id !== id)));
      return json(204);
    }
    return json(500);
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

const sample = (): Node[] => [
  {
    id: 1,
    name: 'Clothing',
    product_count: 0,
    children: [{ id: 2, name: 'Jackets', product_count: 0 }],
  },
  { id: 3, name: 'Gift cards', product_count: 0, children: [] },
  { id: 4, name: 'Footwear', product_count: 5, children: [] },
];

afterEach(() => vi.unstubAllGlobals());

describe('CategoriesPage', () => {
  it('shows skeleton rows while loading', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<CategoriesPage />);
    expect(screen.getByLabelText('Loading categories')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows empty state with a New category action', async () => {
    stubApi([]);
    render(<CategoriesPage />);
    expect(await screen.findByText('No categories yet')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /New category/ }).length).toBeGreaterThan(0);
  });

  it('shows error alert and Retry reloads', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json(500, { detail: 'boom' })));
    render(<CategoriesPage />);
    expect(await screen.findByText(/We couldn't load your categories/)).toBeInTheDocument();
    stubApi(sample());
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Clothing')).toBeInTheDocument();
  });

  it('shows the admin-required message on a 401 list response', async () => {
    vi.stubGlobal('fetch', vi.fn(() => json(401, { detail: { code: 'admin_required', message: 'x' } })));
    render(<CategoriesPage />);
    expect(await screen.findByText(/need an admin account/i)).toBeInTheDocument();
    expect(screen.queryByText(/We couldn't load/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it('lists parents with nested sub-category rows and counts', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    await screen.findByText('Clothing');
    const rows = screen.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Clothing');
    expect(rows[0]).toHaveTextContent('1 sub-category, 0 products');
    expect(rows[1]).toHaveClass('is-sub');
    expect(rows[1]).toHaveTextContent('Jackets');
    expect(rows[1]).toHaveTextContent('0 products');
    expect(screen.getByText('3 parent categories')).toBeInTheDocument();
  });

  it('has no control for assigning products', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    await screen.findByText('Clothing');
    expect(screen.queryByRole('button', { name: /assign/i })).toBeNull();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('shows a created parent category in the list', async () => {
    stubApi([]);
    render(<CategoriesPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: /New category/ }))[0]);
    const dialog = screen.getByRole('dialog', { name: 'New category' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Clothing');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create category' }));
    expect(await screen.findByText('Clothing')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a created sub-category nested under its parent', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add sub-category under Gift cards' }));
    const dialog = screen.getByRole('dialog', { name: 'New sub-category in Gift cards' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Digital');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create sub-category' }));
    await screen.findByText('Digital');
    const rows = screen.getAllByRole('listitem');
    const i = rows.findIndex((r) => r.textContent?.includes('Gift cards'));
    expect(rows[i + 1]).toHaveTextContent('Digital');
    expect(rows[i + 1]).toHaveClass('is-sub');
  });

  it('renames a category and shows the new name', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Rename Jackets' }));
    const dialog = screen.getByRole('dialog', { name: 'Rename Jackets' });
    const input = within(dialog).getByLabelText('Name');
    expect(input).toHaveValue('Jackets');
    await userEvent.clear(input);
    await userEvent.type(input, 'Coats');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText('Coats')).toBeInTheDocument();
    expect(screen.queryByText('Jackets')).toBeNull();
  });

  it('removes an empty category after confirming', async () => {
    const calls = stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Gift cards' }));
    const dialog = screen.getByRole('dialog', { name: 'Remove category' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove category' }));
    await waitFor(() => expect(screen.queryByText('Gift cards')).toBeNull());
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/3'))).toBe(true);
    expect(await screen.findByText('Removed “Gift cards”')).toBeInTheDocument();
  });

  it('removes a sub-category and leaves its parent', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Jackets' }));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Remove sub-category' })).getByRole('button', {
        name: 'Remove sub-category',
      }),
    );
    await waitFor(() => expect(screen.queryByText('Jackets')).toBeNull());
    expect(screen.getByText('Clothing')).toBeInTheDocument();
  });

  it('refuses to remove a category with sub-categories and keeps the row', async () => {
    const calls = stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Clothing' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('wasn’t removed because it still has 1 sub-category');
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect(screen.getByText('Clothing')).toBeInTheDocument();
  });

  it('refuses to remove a category with products and keeps the row', async () => {
    const calls = stubApi(sample());
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Footwear' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('wasn’t removed because it still has 5 products');
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect(screen.getByText('Footwear')).toBeInTheDocument();
  });

  it('shows the refusal when the server refuses a removal', async () => {
    stubApi(sample(), (m) =>
      m === 'DELETE' ? json(409, { detail: { code: 'has_children', message: 'x' } }) : null,
    );
    render(<CategoriesPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'Remove Gift cards' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove category' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('wasn’t removed because it still has');
    expect(screen.getByText('Gift cards')).toBeInTheDocument();
  });

  it('refuses a sub-category under a sub-category and opens no form', async () => {
    stubApi(sample());
    render(<CategoriesPage />);
    const btn = await screen.findByRole('button', { name: /Add sub-category under Jackets/ });
    expect(btn).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(btn);
    expect(await screen.findByRole('alert')).toHaveTextContent('can’t have their own sub-categories');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows a field error for an empty name and sends no request', async () => {
    const calls = stubApi([]);
    render(<CategoriesPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: /New category/ }))[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));
    const input = screen.getByLabelText('Name');
    const msg = screen.getByText('Enter a name for the category.');
    expect(msg).toHaveClass('field-error');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(msg.id);
    expect(calls.filter((c) => c.method !== 'GET')).toHaveLength(0);
  });

  it('keeps the dialog open and shows the message on a name_taken response', async () => {
    stubApi(sample(), (m) => (m === 'POST' ? json(409, { detail: { code: 'name_taken', message: 'x' } }) : null));
    render(<CategoriesPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: /New category/ }))[0]);
    await userEvent.type(screen.getByLabelText('Name'), 'clothing');
    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));
    expect(await screen.findByText(/already used at this level/)).toHaveClass('field-error');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('shows the admin-required message when a write returns 403', async () => {
    stubApi(sample(), (m) => (m === 'POST' ? json(403, { detail: { code: 'admin_required', message: 'x' } }) : null));
    render(<CategoriesPage />);
    await userEvent.click((await screen.findAllByRole('button', { name: /New category/ }))[0]);
    await userEvent.type(screen.getByLabelText('Name'), 'Toys');
    await userEvent.click(screen.getByRole('button', { name: 'Create category' }));
    expect(await screen.findByText(/need an admin account/i)).toBeInTheDocument();
  });
});
