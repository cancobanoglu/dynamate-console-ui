/** Where a task stands, as far as its screen has to know. */
import type { Task } from '../types'

export type TaskTab = 'overview' | 'activity' | 'changes' | 'details'

const UNDER_WAY_MS = 15_000
const JUST_ENDED_MS = 5_000
/** How long the platform may still be adding the changes, the branch and the pull request. */
const FINISHING_MS = 120_000

/** True once nothing more will be run for the task. */
export function isOver(task: Pick<Task, 'status'>): boolean {
  return ['done', 'failed', 'cancelled'].includes(task.status)
}

/** For how many more milliseconds the platform may add to a task that ended; 0: what is there is all. */
export function finishingFor(task: Pick<Task, 'status' | 'completed_at'>, now: number): number {
  if (!isOver(task) || !task.completed_at) return 0
  return Math.max(0, Date.parse(task.completed_at) + FINISHING_MS - now)
}

/** In how many milliseconds the task is worth reading again; false: it will not change any more. */
export function rereadAfter(task: Pick<Task, 'status' | 'completed_at'>, now: number): number | false {
  if (!isOver(task)) return UNDER_WAY_MS
  return finishingFor(task, now) > 0 ? JUST_ENDED_MS : false
}

/** What the screen shows first: what is happening, or what came of it. */
export function openingTab(task: Pick<Task, 'status'>): TaskTab {
  return isOver(task) ? 'overview' : 'activity'
}
