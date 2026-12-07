import type { Person } from '../../api/types';

const initials = (name: string) =>
  name
    .split(' ')
    .map((word) => word[0])
    .join('');

export function PersonCell({ person }: { person: Person | null }) {
  if (!person) return <span style={{ color: 'var(--color-fg-muted)' }}>Unassigned</span>;
  return (
    <span className="cluster">
      <span className="avatar" aria-hidden="true">
        {initials(person.name)}
      </span>
      <span>{person.name}</span>
    </span>
  );
}
