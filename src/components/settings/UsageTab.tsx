import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { CreditCard } from 'lucide-react'
import { usageByDay, usageInMonth, type DayOfUsage, type EndedRun, type TokenUsage } from '../../domain/tokenUsage'
import { tasksApi } from '../../lib/api'
import { readEveryPage } from '../../lib/pages'
import { cn, compactCount } from '../../lib/utils'

const DAYS_SHOWN = 7

export function UsageTab() {
  const { data: tasks, dataUpdatedAt, isError } = useQuery({
    queryKey: ['tasks', 'all'],
    queryFn: () => readEveryPage(tasksApi.list),
  })

  return (
    <div className="space-y-6">
      {tasks ? (
        <Usage runs={tasks} readAt={new Date(dataUpdatedAt)} />
      ) : isError ? (
        <p role="alert" className="note note-bad">
          Token usage could not be read.
        </p>
      ) : (
        <p className="text-sm text-text-secondary">Reading token usage…</p>
      )}

      <div className="h-px bg-border" />

      {/* Billing coming soon */}
      <div className="flex items-start gap-3 rounded-[10px] border border-border bg-surface-muted px-4 py-3">
        <CreditCard size={16} className="mt-0.5 shrink-0 text-text-muted" />
        <div>
          <p className="font-bold text-text-primary">Billing & limits</p>
          <p className="mt-0.5 text-sm text-text-secondary">
            Spend limits, alerts, and billing history are coming in a future release.
          </p>
        </div>
      </div>
    </div>
  )
}

function Usage({ runs, readAt }: { runs: EndedRun[]; readAt: Date }) {
  return (
    <>
      <MonthSummary usage={usageInMonth(readAt, runs)} month={format(readAt, 'MMMM')} />
      <div className="h-px bg-border" />
      <LastDays days={usageByDay(readAt, DAYS_SHOWN, runs)} />
    </>
  )
}

function MonthSummary({ usage, month }: { usage: TokenUsage; month: string }) {
  return (
    <div>
      <p className="font-bold text-text-primary">Monthly token usage</p>
      <p className="mt-1 text-text-secondary">
        <span className="mr-1 text-3xl font-bold tracking-[-0.02em] text-text-primary">{compactCount(usage.input + usage.output)}</span>
        {' '}tokens used in {month}
      </p>
      <p className="mt-1.5 text-sm text-text-secondary">
        {`${compactCount(usage.input)} in · ${compactCount(usage.output)} out`}
      </p>
      {usage.unreported > 0 && (
        <p className="mt-1.5 text-sm text-text-secondary">
          Token counts are missing for {usage.unreported} {usage.unreported === 1 ? 'run' : 'runs'}, so the real total
          may be higher.
        </p>
      )}
      <p className="mt-1.5 text-sm text-text-secondary">
        Counted from the agents' runs. Questions to Ask Dynamate are not included.
      </p>
    </div>
  )
}

function LastDays({ days }: { days: DayOfUsage[] }) {
  const peak = Math.max(...days.map(({ tokens }) => tokens))
  const today = days[days.length - 1]

  return (
    <div>
      <p className="mb-3 font-bold text-text-primary">Last 7 days</p>
      <ol className="flex gap-2 rounded-[10px] border border-border bg-surface-muted px-4 py-4">
        {days.map((day) => (
          <DayBar key={day.day.getTime()} {...day} peak={peak} isToday={day === today} />
        ))}
      </ol>
      <div className="mt-2 flex items-center justify-between text-sm text-text-secondary">
        <span>Peak: <strong className="text-text-primary">{compactCount(peak)}</strong></span>
        <span>Today: <strong className="text-text-primary">{compactCount(today.tokens)}</strong></span>
      </div>
    </div>
  )
}

/** A day without a run has no bar; any other day has one tall enough to be seen. */
function DayBar({ day, tokens, peak, isToday }: DayOfUsage & { peak: number; isToday: boolean }) {
  return (
    <li className="flex-1 text-center" title={`${format(day, 'EEEE, MMMM d')}: ${tokens.toLocaleString('en-US')} tokens`}>
      <div aria-hidden="true" className="mb-1.5 flex h-40 items-end justify-center">
        {tokens > 0 && (
          <div
            className={cn('min-h-1 w-full max-w-[56px] rounded-[6px]', isToday ? 'bg-accent' : 'bg-border-strong opacity-70')}
            style={{ height: `${(tokens / peak) * 100}%` }}
          />
        )}
      </div>
      <span className="text-xs text-text-muted">{format(day, 'EEE')}</span>
      <span className="sr-only">{`: ${compactCount(tokens)} tokens`}</span>
    </li>
  )
}
