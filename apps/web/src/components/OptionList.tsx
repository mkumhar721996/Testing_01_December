import type { MenuOption, OptionKind } from '../api/menu';
import { formatPriceChange } from '../lib/money';

export const KIND_LABEL: Record<OptionKind, string> = {
  size: 'Size',
  add_on: 'Add-on',
  required_choice: 'Required choice',
};

export function OptionList({
  itemName,
  options,
  listClass,
  deltaClass,
}: {
  itemName: string;
  options: MenuOption[];
  listClass: string;
  deltaClass: string;
}) {
  if (!options.length) return null;
  return (
    <ul className={listClass} aria-label={`Options for ${itemName}`}>
      {options.map((o, i) => (
        <li key={i}>
          <span className="badge">{KIND_LABEL[o.kind]}</span>
          <span>{o.label}</span>
          <span className={deltaClass}>{formatPriceChange(o.price_change)}</span>
        </li>
      ))}
    </ul>
  );
}
