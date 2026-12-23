import iconsUrl from '../../design/icons.svg?url';

export type IconName =
  | 'bell'
  | 'cal'
  | 'check'
  | 'clock'
  | 'filter'
  | 'flag'
  | 'home'
  | 'kanban'
  | 'msg'
  | 'plus'
  | 'search'
  | 'sliders'
  | 'tag'
  | 'trash'
  | 'user'
  | 'users';

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${iconsUrl}#i-${name}`} />
    </svg>
  );
}
