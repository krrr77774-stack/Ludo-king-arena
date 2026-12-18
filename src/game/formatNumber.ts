/**
 * Compact K / M / B / T number formatting for coin balances, prices,
 * daily rewards, match stakes, ledger entries, and leaderboard coin totals.
 *
 * Underlying numeric state and calculations always stay exact integers.
 */
export function formatCompactCoins(rawValue: number): string {
  if (!Number.isFinite(rawValue)) return '∞';
  const negative = rawValue < 0;
  const abs = Math.abs(Math.trunc(rawValue));
  if (abs < 1_000) return `${negative ? '-' : ''}${abs}`;

  const tiers: Array<{ threshold: number; suffix: string }> = [
    { threshold: 1_000_000_000_000, suffix: 'T' },
    { threshold: 1_000_000_000, suffix: 'B' },
    { threshold: 1_000_000, suffix: 'M' },
    { threshold: 1_000, suffix: 'K' },
  ];

  for (let i = 0; i < tiers.length; i++) {
    const { threshold, suffix } = tiers[i];
    if (abs >= threshold) {
      const rounded = Math.round((abs / threshold) * 10) / 10;
      if (rounded >= 1_000 && i > 0) {
        // Carry overflow into next suffix (e.g., 999950 -> 1M instead of 1000K)
        return `${negative ? '-' : ''}1${tiers[i - 1].suffix}`;
      }
      const text = Number.isInteger(rounded)
        ? String(rounded)
        : rounded.toFixed(1).replace(/\.0$/, '');
      return `${negative ? '-' : ''}${text}${suffix}`;
    }
  }

  return `${negative ? '-' : ''}${abs}`;
}

export function formatExactCoins(rawValue: number): string {
  if (!Number.isFinite(rawValue)) return 'Unlimited';
  return Math.trunc(rawValue).toLocaleString();
}
