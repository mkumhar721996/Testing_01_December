import { formatDate } from './formatDate';

describe('formatDate', () => {
  const now = new Date(2026, 11, 7, 15, 0);

  it('is relative within a week', () => {
    expect(formatDate(new Date(2026, 11, 7, 9, 0).toISOString(), now)).toBe('Today');
    expect(formatDate(new Date(2026, 11, 6, 9, 0).toISOString(), now)).toBe('Yesterday');
    expect(formatDate(new Date(2026, 11, 3, 9, 0).toISOString(), now)).toBe('4 days ago');
  });

  it('is absolute after a week', () => {
    expect(formatDate(new Date(2026, 10, 28, 9, 0).toISOString(), now)).toBe('28 Nov');
  });
});
