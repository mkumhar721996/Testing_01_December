import sprite from '../../design/icons.svg';

type IconName = 'tag' | 'bell' | 'flag';

export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${sprite}#i-${name}`} />
    </svg>
  );
}
