import { fireEvent, render, screen } from '@testing-library/react';
import MenuItemRow from './MenuItemRow';
import { arancini, bruschetta, margherita } from '../test/fixtures';

describe('MenuItemRow', () => {
  it('shows name and price and adds an available item', () => {
    const onAdd = vi.fn();
    render(<MenuItemRow item={bruschetta} onAdd={onAdd} onSoldOutPress={vi.fn()} />);
    expect(screen.getByText('Tomato bruschetta')).toBeInTheDocument();
    expect(screen.getByText('$7.50')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Add Tomato bruschetta/ }));
    expect(onAdd).toHaveBeenCalledWith(bruschetta);
  });

  it('shows a sold-out item disabled and does not add it', () => {
    const onAdd = vi.fn();
    const onSoldOutPress = vi.fn();
    render(<MenuItemRow item={arancini} onAdd={onAdd} onSoldOutPress={onSoldOutPress} />);
    const add = screen.getByRole('button', { name: /Add Mushroom arancini/ });
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    fireEvent.click(add);
    expect(onAdd).not.toHaveBeenCalled();
    expect(onSoldOutPress).toHaveBeenCalledWith(arancini);
  });

  it('offers options for an item with option groups', () => {
    render(<MenuItemRow item={margherita} onAdd={vi.fn()} onSoldOutPress={vi.fn()} />);
    expect(screen.getByText('from')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Choose options/ })).toBeInTheDocument();
  });
});
