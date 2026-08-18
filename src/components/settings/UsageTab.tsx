import { CreditCard } from 'lucide-react'
import { MOCK_USAGE, formatTokens } from '../../lib/mockUsage'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values)
  const W = 240
  const H = 52
  const barW = Math.floor(W / values.length) - 4

  return (
    <svg width={W} height={H} aria-hidden="true">
      {values.map((v, i) => {
        const barH = Math.max(4, Math.round((v / max) * (H - 16)))
        const x = i * (barW + 4)
        const y = H - barH
        const isToday = i === values.length - 1
        return (
          <g key={i}>
            <rect
              x={x}
              y={y}
              width={barW}
              height={barH}
              rx={3}
              fill={isToday ? 'rgb(var(--color-accent-rgb))' : 'var(--color-border-strong)'}
              opacity={isToday ? 1 : 0.7}
            />
          </g>
        )
      })}
    </svg>
  )
}

export function UsageTab() {
  const { monthlyUsed, monthlyQuota, daily } = MOCK_USAGE
  const pct = Math.min(100, Math.round((monthlyUsed / monthlyQuota) * 100))
  const isHigh = pct >= 80

  return (
    <div className="space-y-6">
      {/* Monthly summary */}
      <div>
        <div className="mb-2 flex items-end justify-between">
          <div>
            <p className="text-[14px] font-semibold text-text-primary">Monthly token usage</p>
            <p className="text-[13px] text-text-secondary">
              <span className="font-semibold text-text-primary">{formatTokens(monthlyUsed)}</span>
              {' '}of {formatTokens(monthlyQuota)} tokens used
            </p>
          </div>
          <span
            className={
              isHigh
                ? 'text-[13px] font-semibold text-status-warning'
                : 'text-[13px] font-semibold text-status-done'
            }
          >
            {pct}%
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${pct}%`,
              background: isHigh
                ? 'var(--color-status-waiting)'
                : 'rgb(var(--color-accent-rgb))',
            }}
          />
        </div>

        <p className="mt-1.5 text-[11px] text-text-muted">
          Resets on the 1st of each month.
        </p>
      </div>

      <div className="h-px bg-border" />

      {/* 7-day chart */}
      <div>
        <p className="mb-3 text-[13px] font-semibold text-text-primary">Last 7 days</p>
        <div className="overflow-hidden rounded-[10px] border border-border bg-surface-muted px-4 py-4">
          <Sparkline values={daily} />
          <div className="mt-1.5 flex justify-between px-0.5">
            {DAY_LABELS.map((d, i) => (
              <span key={i} className="text-[10px] text-text-muted">
                {d}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between text-[12px] text-text-secondary">
          <span>Peak: <strong className="text-text-primary">{formatTokens(Math.max(...daily))}</strong></span>
          <span>Today: <strong className="text-text-primary">{formatTokens(daily[daily.length - 1])}</strong></span>
        </div>
      </div>

      <div className="h-px bg-border" />

      {/* Billing coming soon */}
      <div className="flex items-start gap-3 rounded-[10px] border border-border bg-surface-muted px-4 py-3">
        <CreditCard size={16} className="mt-0.5 shrink-0 text-text-muted" />
        <div>
          <p className="text-[13px] font-semibold text-text-primary">Billing & limits</p>
          <p className="mt-0.5 text-[12px] text-text-secondary">
            Spend limits, alerts, and billing history are coming in a future release.
          </p>
        </div>
      </div>
    </div>
  )
}
