import { Link } from 'react-router-dom'
import { TrendingUp, TrendingDown, MoreHorizontal } from 'lucide-react'
import { cn } from '../../lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  trend?: number
  trendLabel?: string
  /** For figures that should stay low, such as failures: a rise is then bad news and a fall good. */
  risingIsBad?: boolean
  /** Optional react-router-dom path for the "View" button. Omit to hide the button. */
  linkTo?: string
  linkLabel?: string
  /** Show a dash placeholder instead of a value (e.g. when data is unavailable) */
  placeholder?: boolean
}

export function StatCard({
  label,
  value,
  trend,
  trendLabel,
  risingIsBad = false,
  linkTo,
  linkLabel = 'View',
  placeholder = false,
}: StatCardProps) {
  const isPositive = trend != null && trend >= 0
  const isGoodNews = trend != null && (risingIsBad ? trend <= 0 : trend >= 0)
  const tone = isGoodNews ? 'text-green-600' : 'text-red-500'

  return (
    <div className="card flex flex-col">
      <div className="flex items-center justify-between mb-2">
        <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
          {label}
        </p>
        <button type="button" className="text-text-muted hover:text-text-primary transition-colors">
          <MoreHorizontal size={16} />
        </button>
      </div>

      <p className="text-[32px] font-bold tracking-[-0.02em] text-text-primary leading-none">
        {placeholder ? <span className="text-text-muted">—</span> : value}
      </p>

      {trend != null && (
        <div className="flex items-center gap-1.5 mt-2">
          {isPositive ? (
            <TrendingUp size={13} className={tone} />
          ) : (
            <TrendingDown size={13} className={tone} />
          )}
          <span className={cn('text-[12px] font-medium', tone)}>
            {trend > 0 ? '+' : ''}
            {trend}%
          </span>
          {trendLabel && (
            <span className="text-[12px] text-text-muted">{trendLabel}</span>
          )}
        </div>
      )}

      {linkTo && (
        <Link
          to={linkTo}
          className="btn btn-outline mt-3 w-full justify-center text-[13px]"
        >
          {linkLabel}
        </Link>
      )}
    </div>
  )
}
