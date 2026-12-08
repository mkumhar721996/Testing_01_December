import { fireEvent, render, screen, within } from '@testing-library/react';
import ItemDetail from './ItemDetail';
import { margherita, soldOutRagu } from './fixtures';

const price = () => screen.getByRole('status', { name: /price/i });

describe('ItemDetail', () => {
  it('shows description, photo, price and availability', () => {
    render(<ItemDetail item={margherita} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Margherita pizza' })).toBeInTheDocument();
    expect(screen.getByText(/San Marzano tomato/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Photo of Margherita pizza' })).toBeInTheDocument();
    expect(price()).toHaveTextContent('$13.00');
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('shows a placeholder when there is no photo', () => {
    render(<ItemDetail item={{ ...margherita, photo_url: null }} />);
    expect(screen.getByText('No photo yet')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('renders the photo as an image element and ignores unsafe photo URLs', () => {
    const { unmount } = render(<ItemDetail item={margherita} />);
    expect(screen.getByRole('img', { name: 'Photo of Margherita pizza' })).toHaveAttribute(
      'src',
      '/photos/margherita.jpg',
    );
    unmount();
    render(<ItemDetail item={{ ...margherita, photo_url: 'javascript:alert(1)' }} />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('No photo yet')).toBeInTheDocument();
  });

  it('lets each size be chosen, none preselected, marked required', () => {
    render(<ItemDetail item={margherita} />);
    const group = screen.getByRole('group', { name: /size/i });
    const sizes = within(group).getAllByRole('radio');
    expect(sizes).toHaveLength(3);
    sizes.forEach((s) => expect(s).not.toBeChecked());
    expect(group).toHaveTextContent('Required');
    expect(sizes[0]).toBeRequired();
    fireEvent.click(sizes[1]);
    expect(sizes[1]).toBeChecked();
  });

  it('lets each add-on be chosen', () => {
    render(<ItemDetail item={margherita} />);
    const addons = within(screen.getByRole('group', { name: /add-ons/i })).getAllByRole('checkbox');
    expect(addons).toHaveLength(3);
    fireEvent.click(addons[0]);
    expect(addons[0]).toBeChecked();
  });

  it('lets each removal be chosen', () => {
    render(<ItemDetail item={margherita} />);
    const removals = within(screen.getByRole('group', { name: /removals/i })).getAllByRole(
      'checkbox',
    );
    expect(removals).toHaveLength(2);
    fireEvent.click(removals[1]);
    expect(removals[1]).toBeChecked();
  });

  it('omits groups the item does not have', () => {
    render(<ItemDetail item={{ ...margherita, sizes: [], addons: [], removals: [] }} />);
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('changes the price to the chosen size', () => {
    render(<ItemDetail item={margherita} />);
    fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
    expect(price()).toHaveTextContent('$16.00');
  });

  it('adds the chosen add-on to the price', () => {
    render(<ItemDetail item={margherita} />);
    fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Spicy salami/ }));
    expect(price()).toHaveTextContent('$19.00');
  });

  it('leaves the price unchanged for a removal', () => {
    render(<ItemDetail item={margherita} />);
    const before = price().textContent!;
    fireEvent.click(screen.getByRole('checkbox', { name: /No basil/ }));
    expect(price()).toHaveTextContent(before);
  });

  it('marks a sold-out item unavailable but keeps price and options enabled', () => {
    render(<ItemDetail item={soldOutRagu} />);
    expect(price()).toHaveTextContent('$17.50');
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(screen.queryByText('Available')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /unavailable/i })).toBeDisabled();
    screen.getAllByRole('radio').forEach((r) => expect(r).toBeEnabled());
    screen.getAllByRole('checkbox').forEach((c) => expect(c).toBeEnabled());
    fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
    expect(price()).toHaveTextContent('$21.00');
  });

  it('asks for a size when adding without one', () => {
    const onAdd = vi.fn();
    render(<ItemDetail item={margherita} onAddToOrder={onAdd} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add to order' }));
    expect(screen.getByText('Choose a size to continue.')).toBeVisible();
    expect(screen.getAllByRole('radio')[0]).toHaveFocus();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('calls onAddToOrder once a size is chosen', () => {
    const onAdd = vi.fn();
    render(<ItemDetail item={margherita} onAddToOrder={onAdd} />);
    fireEvent.click(screen.getByRole('radio', { name: /Large/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add to order' }));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
