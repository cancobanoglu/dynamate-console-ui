import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { TaskStatus } from '../../types'

interface StatusBadgeProps {
  status: TaskStatus
  className?: string
}

const CONFIG: Record<TaskStatus, { classes: string; dot?: boolean }> = {
  pending: { classes: 'bg-gray-100 text-gray-500' },
  running: {
    classes: 'bg-accent-light text-accent',
    dot: true,
  },
  done: { classes: 'bg-green-50 text-green-700' },
  failed: { classes: 'bg-red-50 text-red-700' },
  waiting_human: {
    classes: 'bg-amber-50 text-amber-700',
  },
  cancelled: { classes: 'bg-gray-100 text-gray-500' },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const t = useT()
  const known = status in CONFIG ? status : 'pending'
  const config = CONFIG[known]

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[12px] font-medium',
        config.classes,
        className
      )}
    >
      {config.dot && (
        <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse-dot flex-shrink-0" />
      )}
      {t(`task.status.${known}`)}
    </span>
  )
}
