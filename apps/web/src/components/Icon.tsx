import iconsUrl from '../../design/icons.svg';

export type IconName = 'clock' | 'plus' | 'users' | 'user';

export default function Icon({ name, large }: { name: IconName; large?: boolean }) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      style={large ? { width: 'var(--icon-size-lg)', height: 'var(--icon-size-lg)' } : undefined}
    >
      <use href={`${iconsUrl}#i-${name}`} />
    </svg>
  );
}
