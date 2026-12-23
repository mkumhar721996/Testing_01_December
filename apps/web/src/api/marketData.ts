export type RangeKey = '1D' | '1W' | '1M' | '1Y';

export const RANGES: RangeKey[] = ['1D', '1W', '1M', '1Y'];

export interface SeriesPoint {
  label: string;
  price: number;
}

export interface IndexQuote {
  symbol: string;
  name: string;
  level: number;
  change_pct: number;
}

export interface Ticker {
  symbol: string;
  name: string;
  price: number;
  change_pct: number;
  currency: string;
  series: Record<RangeKey, SeriesPoint[]>;
}

export interface MarketData {
  as_of: string | null;
  indices: IndexQuote[];
  watchlist: Ticker[];
}

export async function fetchMarketData(): Promise<MarketData> {
  const response = await fetch('/api/market-data');
  if (!response.ok) {
    throw new Error(`Market data request failed: ${response.status}`);
  }
  return response.json();
}
