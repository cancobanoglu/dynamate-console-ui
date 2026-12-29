/** What the overview says about the workspace's tasks, counted from the tasks themselves. */
import type { Task } from '../types'
import { isOver } from './taskProgress'

/** Tasks that ended, created last first, as the platform lists them; `total` counts those it left out too. */
export interface EndedTasks {
  items: Pick<Task, 'created_at' | 'completed_at'>[]
  total: number
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** How many percent more tasks ended in the last seven days than in the seven before; null: nothing to compare with. */
export function changeOnPreviousWeek(ended: EndedTasks, now: number): number | null {
  const weekAgo = now - WEEK_MS
  const twoWeeksAgo = weekAgo - WEEK_MS
  if (!reachesBackTo(twoWeeksAgo, ended)) return null

  const weekBefore = countEnded(ended, twoWeeksAgo, weekAgo)
  if (weekBefore === 0) return null
  const lastWeek = countEnded(ended, weekAgo, now)
  return Math.round(((lastWeek - weekBefore) / weekBefore) * 100)
}

/** How many of the tasks ended on that calendar day, by the reader's own clock; the platform writes UTC. */
export function countEndedOn(day: Date, tasks: EndedTasks['items']): number {
  return tasks.filter(
    ({ completed_at }) => completed_at && new Date(completed_at).toDateString() === day.toDateString()
  ).length
}

/** How long the task took, or has been taking until `now`; null: it never started, or its end is not known. */
export function secondsTaken(
  task: Pick<Task, 'status' | 'started_at' | 'completed_at'>,
  now: number
): number | null {
  if (!task.started_at) return null
  if (isOver(task) && !task.completed_at) return null
  const until = task.completed_at ? Date.parse(task.completed_at) : now
  return Math.max(0, (until - Date.parse(task.started_at)) / 1000)
}

/** Each count's share of them all, in whole percent. */
export function sharesOf<Name extends string>(counts: Record<Name, number>): Record<Name, number> {
  const names = Object.keys(counts) as Name[]
  const total = names.reduce((sum, name) => sum + counts[name], 0)
  const shares = names.map((name) => [name, total === 0 ? 0 : Math.round((counts[name] / total) * 100)])
  return Object.fromEntries(shares) as Record<Name, number>
}

/** A list that was cut off after `since` may lack tasks that ended since then. */
function reachesBackTo(since: number, { items, total }: EndedTasks): boolean {
  const oldest = items.at(-1)
  return items.length >= total || (oldest !== undefined && Date.parse(oldest.created_at) <= since)
}

function countEnded({ items }: EndedTasks, after: number, until: number): number {
  return items.filter(({ completed_at }) => {
    if (!completed_at) return false
    const endedAt = Date.parse(completed_at)
    return endedAt > after && endedAt <= until
  }).length
}
