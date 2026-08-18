export interface UsageData {
  monthlyUsed: number
  monthlyQuota: number
  /** Token counts for the last 7 days, index 0 = oldest */
  daily: [number, number, number, number, number, number, number]
}

export const MOCK_USAGE: UsageData = {
  monthlyUsed: 284_500,
  monthlyQuota: 500_000,
  daily: [18_200, 34_700, 27_300, 41_800, 52_400, 38_900, 71_200],
}

export function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}
