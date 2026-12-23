import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMarketData, RANGES } from './api/marketData';
import type { MarketData, RangeKey } from './api/marketData';
import { formatAsOf, formatChange, formatLevel } from './format';
import PriceChart from './PriceChart';
import styles from './StockDashboard.module.css';

type Status = 'loading' | 'ready' | 'error';

const VIEW_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'watchlist', label: 'Watchlist' },
  { id: 'portfolio', label: 'Portfolio' },
];

function ChangeBadge({ pct, digits }: { pct: number; digits: number }) {
  return (
    <span className={`badge ${pct < 0 ? 'badge-danger' : 'badge-success'}`}>
      {formatChange(pct, digits)}
    </span>
  );
}

function LoadingNote() {
  return (
    <p role="status" className="text-muted">
      Loading market data…
    </p>
  );
}

function Skeleton() {
  return (
    <div>
      <LoadingNote />
      <div className={styles.skelIndex}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={`skeleton ${styles.skelTile}`} />
        ))}
      </div>
      <div className={`${styles.main} ${styles.skelMain}`}>
        <div className={`skeleton ${styles.skelBox}`} />
        <div className={`skeleton ${styles.skelBox}`} />
      </div>
    </div>
  );
}

export default function StockDashboard() {
  const [status, setStatus] = useState<Status>('loading');
  const [data, setData] = useState<MarketData | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [range, setRange] = useState<RangeKey>('1D');
  const latest = useRef(0);

  // Keeps `data` while loading so a refresh leaves the previous prices on screen.
  const load = useCallback(() => {
    const request = ++latest.current;
    setStatus('loading');
    fetchMarketData().then(
      (next) => {
        if (request !== latest.current) return;
        setData(next);
        setStatus('ready');
      },
      () => {
        if (request !== latest.current) return;
        setStatus('error');
      },
    );
  }, []);

  useEffect(() => {
    load();
    return () => {
      latest.current++;
    };
  }, [load]);

  const header = (
    <div className="page-header">
      <div className="page-title">
        <h2 className="text-3xl">Market dashboard</h2>
        {data?.as_of && (
          <span className="text-muted text-sm">Prices as of {formatAsOf(data.as_of)}</span>
        )}
      </div>
      <div className="page-actions">
        <button className="btn btn-secondary" type="button" onClick={load}>
          Refresh
        </button>
      </div>
    </div>
  );

  const tabs = (
    <div className={`tabs ${styles.viewTabs}`} role="tablist" aria-label="Dashboard views">
      {VIEW_TABS.map((tab, i) => (
        <button
          key={tab.id}
          className="tab"
          type="button"
          role="tab"
          aria-selected={i === 0}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );

  let body;
  if (status === 'error') {
    body = (
      <>
        <div className="alert alert-danger" role="alert">
          <strong>Unable to load market data</strong>
        </div>
        <div>
          <button className="btn btn-primary" type="button" onClick={load}>
            Retry
          </button>
        </div>
      </>
    );
  } else if (!data) {
    body = <Skeleton />;
  } else if (data.indices.length === 0 && data.watchlist.length === 0) {
    body = (
      <>
        {status === 'loading' && <LoadingNote />}
        <div className="card empty-state">
          <h3 className="text-xl">No market data available</h3>
        </div>
      </>
    );
  } else {
    const ticker = data.watchlist.find((t) => t.symbol === selected) ?? data.watchlist[0];
    body = (
      <>
        {status === 'loading' && <LoadingNote />}
        <ul className={styles.index} aria-label="Market indices">
          {data.indices.map((index) => (
            <li key={index.symbol} className="card stat">
              <span className="stat-label">{index.name}</span>
              <span className="stat-value">{formatLevel(index.level)}</span>
              <span>
                <ChangeBadge pct={index.change_pct} digits={2} />
              </span>
            </li>
          ))}
        </ul>

        <div className={styles.main}>
          {ticker && (
            <div className="card">
              <div className="card-header">
                <div>
                  <h3 className="text-xl">{ticker.symbol} price</h3>
                  <span className={styles.legend}>
                    {ticker.name} · {formatLevel(ticker.price)} {ticker.currency}
                  </span>
                </div>
                <div className="tabs" role="tablist" aria-label="Period">
                  {RANGES.map((key) => (
                    <button
                      key={key}
                      className="tab"
                      type="button"
                      role="tab"
                      aria-selected={key === range}
                      onClick={() => setRange(key)}
                    >
                      {key}
                    </button>
                  ))}
                </div>
              </div>
              <PriceChart symbol={ticker.symbol} range={range} points={ticker.series[range]} />
            </div>
          )}

          <div className="card">
            <div className="card-header">
              <h3 className={`text-xl ${styles.watchTitle}`}>
                Watchlist{' '}
                <span className="badge badge-primary">{data.watchlist.length} tickers</span>
              </h3>
            </div>
            <div className={styles.watch}>
              {data.watchlist.map((t) => (
                <button
                  key={t.symbol}
                  className={styles.row}
                  type="button"
                  aria-current={t.symbol === ticker?.symbol}
                  onClick={() => setSelected(t.symbol)}
                >
                  <span className={styles.symbol}>
                    {t.symbol}
                    <span className={styles.name}>{t.name}</span>
                  </span>
                  <span className={styles.num}>{formatLevel(t.price)}</span>
                  <ChangeBadge pct={t.change_pct} digits={1} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <div className="page">
      {header}
      {tabs}
      <div className="page-body" aria-busy={status === 'loading'}>
        {body}
      </div>
    </div>
  );
}
