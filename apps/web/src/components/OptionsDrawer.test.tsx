import { fireEvent, render, screen } from '@testing-library/react';
import OptionsDrawer from './OptionsDrawer';
import { margherita } from '../test/fixtures';

describe('OptionsDrawer', () => {
  it('lists sizes, add-ons and required choices with price changes', () => {
    render(<OptionsDrawer item={margherita} onClose={vi.fn()} onAdd={vi.fn()} />);
    expect(screen.getByRole('group', { name: /Size/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Crust/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: /Add-ons/ })).toBeInTheDocument();
    expect(screen.getByText('+$3.00')).toBeInTheDocument();
    expect(screen.getByText('+$2.50')).toBeInTheDocument();
    expect(screen.getAllByText('No change')).toHaveLength(2);
  });

  it('keeps Add disabled until every required choice is picked', () => {
    const onAdd = vi.fn();
    const onClose = vi.fn();
    render(<OptionsDrawer item={margherita} onClose={onClose} onAdd={onAdd} />);
    const add = screen.getByRole('button', { name: /Add to cart/ });
    expect(add).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Medium, 12 in/));
    expect(add).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Gluten-free/));
    expect(add).toBeEnabled();
    expect(add).toHaveTextContent('Add to cart, $17.50');
    fireEvent.click(add);
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledWith(margherita, 1750);
    expect(onClose).toHaveBeenCalled();
  });

  it('wraps Tab focus inside the drawer and restores focus to the opener on close', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const { unmount } = render(<OptionsDrawer item={margherita} onClose={vi.fn()} onAdd={vi.fn()} />);
    const close = screen.getByRole('button', { name: 'Close' });
    const add = screen.getByRole('button', { name: /Add to cart/ });
    close.focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).not.toBe(opener);
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
    expect(add).toBeDisabled();
    unmount();
    expect(document.activeElement).toBe(opener);
    opener.remove();
  });

  it('adds checked add-ons to the price', () => {
    render(<OptionsDrawer item={margherita} onClose={vi.fn()} onAdd={vi.fn()} />);
    fireEvent.click(screen.getByLabelText(/Small, 9 in/));
    fireEvent.click(screen.getByLabelText(/Classic/));
    fireEvent.click(screen.getByLabelText(/Black olives/));
    expect(screen.getByRole('button', { name: /Add to cart/ })).toHaveTextContent('$13.00');
    fireEvent.click(screen.getByLabelText(/Black olives/));
    expect(screen.getByRole('button', { name: /Add to cart/ })).toHaveTextContent('$12.00');
  });
});
