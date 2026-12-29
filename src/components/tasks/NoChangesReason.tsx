import { useEffect, useState } from 'react'
import { whyNoChanges } from '../../domain/taskOutcome'
import { finishingFor } from '../../domain/taskProgress'
import { useT } from '../../i18n/context'
import type { Task } from '../../types'

/** Why there is no change to look at. For a task that just ended this can still turn out differently. */
export function NoChangesReason({ task }: { task: Task }) {
  return <Reason key={task.completed_at} task={task} />
}

function Reason({ task }: { task: Task }) {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  const finishing = finishingFor(task, now)
  useEffect(() => {
    if (finishing === 0) return
    const timer = setTimeout(() => setNow(Date.now()), finishing)
    return () => clearTimeout(timer)
  }, [finishing])
  return <>{t(`task.changes.none.${whyNoChanges(task, now)}`)}</>
}
