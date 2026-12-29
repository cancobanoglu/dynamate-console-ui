import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { TaskLogState } from './useTaskLog'

/** Whether the steps on the screen are still the latest ones. */
export function LogConnection({ state }: { state: TaskLogState }) {
  const t = useT()
  return (
    <span
      role="status"
      className={cn(
        'flex items-center gap-1.5 text-[12.5px]',
        state === 'lost' ? 'text-status-failed' : 'text-text-secondary'
      )}
    >
      {state === 'live' && <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-status-running" />}
      {t(`task.activity.state.${state}`)}
    </span>
  )
}
