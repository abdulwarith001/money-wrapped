export function formatMoney(
  amount: number,
  symbol: string,
  options?: { compact?: boolean; hide?: boolean; decimals?: number }
): string {
  if (options?.hide) {
    return `${symbol}•••••`;
  }
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (options?.compact) {
    if (abs >= 1_000_000_000) return `${sign}${symbol}${(abs / 1_000_000_000).toFixed(2)}B`;
    if (abs >= 1_000_000) return `${sign}${symbol}${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 100_000) return `${sign}${symbol}${(abs / 1_000).toFixed(1)}K`;
  }

  const decimals = options?.decimals ?? (abs >= 1000 ? 0 : 2);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatDateRange(start: Date, end: Date): string {
  const sameYear = start.getFullYear() === end.getFullYear();
  const fmtStart = start.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
  const fmtEnd = end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  return `${fmtStart} – ${fmtEnd}`;
}

export function formatFullDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatHour(hour: number): string {
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${suffix}`;
}
