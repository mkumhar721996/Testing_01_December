import type { CSSProperties } from 'react';
import { percent } from '../format';

interface Props {
  done: number;
  total: number;
  label: string;
}

export default function ProgressMeter({ done, total, label }: Props) {
  const style = { '--progress': `${percent(done, total)}%` } as CSSProperties;
  return (
    <div
      className="progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      style={style}
    >
      <span />
    </div>
  );
}
