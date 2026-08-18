import { cn } from '../../lib/utils'
import type { TaskStatus } from '../../types'

interface StatusBadgeProps {
  status: TaskStatus
  className?: string
}

const CONFIG: Record<TaskStatus, { label: string; classes: string; dot?: boolean }> = {
  pending: { label: 'Pending', classes: 'bg-gray-100 text-gray-500' },
  running: {
    label: 'Running',
    classes: 'bg-accent-light text-accent',
    dot: true,
  },
  done: { label: 'Done', classes: 'bg-green-50 text-green-700' },
  failed: { label: 'Failed', classes: 'bg-red-50 text-red-700' },
  waiting_human: {
    label: 'Waiting',
    classes: 'bg-amber-50 text-amber-700',
  },
  cancelled: { label: 'Cancelled', classes: 'bg-gray-100 text-gray-500' },
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = CONFIG[status] ?? CONFIG.pending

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
      {config.label}
    </span>
  )
}
