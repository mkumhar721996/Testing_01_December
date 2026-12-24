import spriteUrl from '../../design/icons.svg?url';

export type IconName =
  | 'home'
  | 'kanban'
  | 'check'
  | 'cal'
  | 'user'
  | 'users'
  | 'bell'
  | 'search'
  | 'sliders'
  | 'plus'
  | 'filter'
  | 'flag'
  | 'clock'
  | 'tag'
  | 'msg'
  | 'trash';

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${spriteUrl}#i-${name}`} />
    </svg>
  );
}
