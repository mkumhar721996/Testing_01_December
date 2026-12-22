import spriteUrl from '../../design/icons.svg?url';

export type IconName = 'home' | 'sliders' | 'cal' | 'clock' | 'tag' | 'user' | 'menu';

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${spriteUrl}#i-${name}`} />
    </svg>
  );
}
