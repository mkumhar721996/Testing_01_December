import { render } from '@testing-library/react';
import { highlight } from './highlight';

describe('highlight', () => {
  it('marks a case-insensitive infix match and keeps original casing', () => {
    const { container } = render(<p>{highlight('Chicken Caesar Salad', 'AESAR')}</p>);
    expect(container.querySelector('mark')?.textContent).toBe('aesar');
    expect(container.textContent).toBe('Chicken Caesar Salad');
  });

  it('renders markup in text as text', () => {
    const { container } = render(<p>{highlight('Fish <b>bold</b>', 'fish')}</p>);
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toBe('Fish <b>bold</b>');
  });

  it('returns the text unchanged without a match', () => {
    const { container } = render(<p>{highlight('Tiramisu', 'xyz')}</p>);
    expect(container.querySelector('mark')).toBeNull();
  });
});
