import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import StockDashboard from './StockDashboard';
import type { MarketData, Ticker } from './api/marketData';

const RANGE_POINTS = { '1D': 48, '1W': 35, '1M': 30, '1Y': 52 };

function makeSeries(): Ticker['series'] {
  return Object.fromEntries(
    Object.entries(RANGE_POINTS).map(([range, n]) => [
      range,
      Array.from({ length: n }, (_, i) => ({ label: `p${i}`, price: 100 + i })),
    ]),
  ) as Ticker['series'];
}

const INDICES = [
  { symbol: 'SPX', name: 'S&P 500', level: 5412.3, change_pct: 0.84 },
  { symbol: 'IXIC', name: 'NASDAQ', level: 17108.55, change_pct: 1.12 },
  { symbol: 'DJI', name: 'Dow Jones', level: 39281.07, change_pct: -0.21 },
  { symbol: 'VIX', name: 'VIX', level: 14.62, change_pct: -3.4 },
  { symbol: 'NIFTY', name: 'Nifty 50', level: 22147.8, change_pct: 0.67 },
  { symbol: 'QQQ', name: 'QQQ', level: 462.18, change_pct: 1.05 },
];

const SYMBOLS = [
  'AAPL', 'MSFT', 'NVDA', 'TSLA', 'AMZN', 'GOOGL', 'JPM', 'XOM', 'AMD',
  'META', 'RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'SBIN', 'BHARTIARTL',
];

function makeData(symbols: string[] = SYMBOLS): MarketData {
  return {
    as_of: '2026-12-23T21:00:00Z',
    indices: INDICES,
    watchlist: symbols.map((symbol, i) => ({
      symbol,
      name: symbol === 'AAPL' ? 'Apple' : `${symbol} Corp`,
      price: symbol === 'AAPL' ? 189.84 : 300 + i,
      change_pct: symbol === 'AAPL' ? 1.2 : -0.5,
      currency: 'USD',
      series: makeSeries(),
    })),
  };
}

const EMPTY: MarketData = { as_of: null, indices: [], watchlist: [] };

function okResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}

function stubFetch(...responses: unknown[]) {
  const fn = vi.fn();
  responses.forEach((r) => fn.mockImplementationOnce(() => r));
  vi.stubGlobal('fetch', fn);
  return fn;
}

async function renderLoaded(data: MarketData = makeData()) {
  stubFetch(Promise.resolve(okResponse(data)));
  const view = render(<StockDashboard />);
  await screen.findByRole('heading', { level: 2, name: 'Market dashboard' });
  return view;
}

afterEach(() => vi.unstubAllGlobals());

describe('StockDashboard', () => {
  it('shows the header with heading, close time and Refresh (AC1-AC4)', async () => {
    await renderLoaded({ ...makeData(), delayed: true } as MarketData);
    expect(screen.getByRole('heading', { level: 2, name: 'Market dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Prices as of 4:00 pm close, 23 Dec')).toBeInTheDocument();
    expect(screen.queryByText(/delay/i)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh' })).toBeInTheDocument();
  });

  it('shows loading and keeps previous prices on Refresh (AC5, AC6)', async () => {
    const fetchFn = stubFetch(Promise.resolve(okResponse(makeData())), new Promise(() => {}));
    render(<StockDashboard />);
    await screen.findByRole('heading', { level: 2, name: 'Market dashboard' });
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(fetchFn).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent('Loading market data');
    expect(screen.getByText('189.84')).toBeInTheDocument();
  });

  it('shows six index tiles with level and signed change (AC7, AC8)', async () => {
    await renderLoaded();
    const tiles = within(screen.getByRole('list', { name: 'Market indices' })).getAllByRole(
      'listitem',
    );
    expect(
      tiles.map((t) =>
        within(t).getByText(/^(S&P 500|NASDAQ|Dow Jones|VIX|Nifty 50|QQQ)$/).textContent,
      ),
    ).toEqual(['S&P 500', 'NASDAQ', 'Dow Jones', 'VIX', 'Nifty 50', 'QQQ']);
    expect(within(tiles[0]).getByText('5,412.30')).toBeInTheDocument();
    expect(within(tiles[0]).getByText('▲ +0.84%')).toBeInTheDocument();
    expect(within(tiles[2]).getByText('▼ -0.21%')).toBeInTheDocument();
  });

  it('shows the selected ticker and range buttons (AC9-AC12)', async () => {
    await renderLoaded();
    expect(screen.getByRole('heading', { name: 'AAPL price' })).toBeInTheDocument();
    expect(screen.getByText('Apple · 189.84 USD')).toBeInTheDocument();
    expect(screen.getAllByRole('tab', { name: /^(1D|1W|1M|1Y)$/ })).toHaveLength(4);
    expect(screen.getByRole('tab', { name: '1D' })).toHaveAttribute('aria-selected', 'true');
    for (const [range, n] of [
      ['1W', '35'],
      ['1M', '30'],
      ['1Y', '52'],
      ['1D', '48'],
    ]) {
      fireEvent.click(screen.getByRole('tab', { name: range }));
      expect(screen.getByRole('img', { name: `AAPL price, ${range}` })).toBeInTheDocument();
      expect(screen.getByTestId('price-line')).toHaveAttribute('data-points', n);
    }
  });

  it('retitles the chart when a watchlist row is picked', async () => {
    await renderLoaded();
    fireEvent.click(screen.getByRole('button', { name: /^MSFT/ }));
    expect(screen.getByRole('heading', { name: 'MSFT price' })).toBeInTheDocument();
  });

  it('lists the watchlist (AC13-AC16)', async () => {
    await renderLoaded();
    expect(screen.getByRole('heading', { name: /^Watchlist/ })).toHaveTextContent(
      'Watchlist 17 tickers',
    );
    const rows = screen.getAllByRole('button', { name: new RegExp(`^(${SYMBOLS.join('|')})\\b`) });
    expect(rows).toHaveLength(17);
    expect(within(rows[0]).getByText('Apple')).toBeInTheDocument();
    expect(within(rows[0]).getByText('189.84')).toBeInTheDocument();
    expect(within(rows[0]).getByText('▲ +1.2%')).toBeInTheDocument();
    expect(within(rows[1]).getByText('▼ -0.5%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add|remove/i })).not.toBeInTheDocument();
  });

  it.each([1, 25])('lists every ticker when the watchlist holds %i (AC15)', async (count) => {
    const symbols = Array.from({ length: count }, (_, i) => `AB${i}`);
    await renderLoaded(makeData(symbols));
    expect(screen.getAllByRole('button', { name: /^AB\d+/ })).toHaveLength(count);
  });

  it('shows three inert tabs (AC17, AC18)', async () => {
    const { container } = await renderLoaded();
    expect(screen.getAllByRole('tab', { name: /^(Overview|Watchlist|Portfolio)$/ })).toHaveLength(
      3,
    );
    const before = container.innerHTML;
    for (const name of ['Watchlist', 'Portfolio', 'Overview']) {
      fireEvent.click(screen.getByRole('tab', { name }));
      expect(container.innerHTML).toBe(before);
    }
  });

  it('shows the empty state (AC19, AC20)', async () => {
    stubFetch(Promise.resolve(okResponse(EMPTY)));
    render(<StockDashboard />);
    expect(await screen.findByText('No market data available')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Market indices' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^AAPL/ })).not.toBeInTheDocument();
  });

  it.each([
    ['rejects', () => Promise.reject(new Error('offline'))],
    ['returns 500', () => Promise.resolve({ ok: false, status: 500, json: async () => ({}) })],
  ])('shows the error and Retry when the request %s (AC21-AC23)', async (_, failure) => {
    stubFetch(failure(), new Promise(() => {}));
    render(<StockDashboard />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load market data');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('status')).toHaveTextContent('Loading market data');
  });
});
