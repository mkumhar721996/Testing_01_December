import iconsUrl from '../../design/icons.svg?url';

type Glyph = 'plus' | 'flag' | 'trash';

export function Icon({ name }: { name: Glyph }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`${iconsUrl}#i-${name}`} />
    </svg>
  );
}
