export function formatLevel(n: number): string {
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** `▲ +0.84%` for an up change, `▼ -0.21%` for a down one; zero counts as up. */
export function formatChange(pct: number, digits = 2): string {
  const arrow = pct < 0 ? '▼' : '▲';
  const sign = pct < 0 ? '-' : '+';
  return `${arrow} ${sign}${Math.abs(pct).toFixed(digits)}%`;
}

/** `4:00 pm close, 23 Dec`, in New York time. */
export function formatAsOf(iso: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    day: 'numeric',
    month: 'short',
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ${get('dayPeriod').toLowerCase()} close, ${get('day')} ${get('month')}`;
}
