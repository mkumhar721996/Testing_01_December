import iconsUrl from '../../design/icons.svg?url';

export type IconName = 'plus' | 'trash';

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${iconsUrl}#i-${name}`} />
    </svg>
  );
}
