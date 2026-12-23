import type { SeriesPoint } from './api/marketData';
import { formatLevel } from './format';
import styles from './PriceChart.module.css';

const WIDTH = 600;
const HEIGHT = 200;
const GRID_LINES = [0, 0.5, 1];

interface Props {
  symbol: string;
  range: string;
  points: SeriesPoint[];
}

export default function PriceChart({ symbol, range, points }: Props) {
  const prices = points.map((p) => p.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const step = points.length > 1 ? WIDTH / (points.length - 1) : 0;
  const line = points
    .map((p, i) => `${(i * step).toFixed(1)},${(HEIGHT - ((p.price - min) / span) * HEIGHT).toFixed(1)}`)
    .join(' ');

  return (
    <div className={styles.chart}>
      <div className={styles.box}>
        <svg
          className={styles.svg}
          role="img"
          aria-label={`${symbol} price, ${range}`}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
        >
          {GRID_LINES.map((g) => (
            <line
              key={g}
              className={styles.grid}
              x1={0}
              x2={WIDTH}
              y1={g * HEIGHT}
              y2={g * HEIGHT}
              vectorEffect="non-scaling-stroke"
            />
          ))}
          <polyline
            data-testid="price-line"
            data-points={points.length}
            className={styles.line}
            points={line}
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <span className={`${styles.axis} ${styles.max}`}>{formatLevel(max)}</span>
        <span className={`${styles.axis} ${styles.min}`}>{formatLevel(min)}</span>
      </div>
      <div className={styles.xaxis}>
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}
