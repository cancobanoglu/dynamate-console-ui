/** What a run left behind, read from the loosely typed result the platform stores. */
import type { IgnoredNames, KeptWork, Task, TaskChanges } from '../types'
import { finishingFor, isOver } from './taskProgress'

export interface TaskOutcome {
  summary: string
  /** What the platform has to say about how the result came about. */
  note: string | null
  pullRequestUrl: string | null
  /** The branch the run's work was pushed to. */
  branch: string | null
  changes: TaskChanges | null
  /** What the repository's own rules kept out of the change. */
  ignored: IgnoredNames | null
  /** Where the agent's files still are, when they are nowhere else as a whole. */
  kept: KeptWork | null
}

export type NoChangesReason = 'running' | 'finishing' | 'cancelled' | 'review' | 'noRepository' | 'nothingRecorded'

export function outcomeOf(task: Task): TaskOutcome {
  const result = (task.result ?? {}) as Record<string, unknown>
  return {
    summary: text(result.summary) ?? text(result.output) ?? '',
    note: text(result.note),
    pullRequestUrl: text(result.mr_url),
    branch: text(result.branch),
    changes: (result.changes as TaskChanges | undefined) ?? null,
    ignored: (result.ignored as IgnoredNames | undefined) ?? null,
    kept: (result.kept as KeptWork | undefined) ?? null,
  }
}

/** Why a task has no recorded change; the platform looks for one only once a run has ended. */
export function whyNoChanges(task: Task, now: number): NoChangesReason {
  if (task.kind === 'review') return 'review'
  if (!task.repo_url && !task.repository) return 'noRepository'
  if (task.status === 'cancelled') return 'cancelled'
  if (!isOver(task)) return 'running'
  return finishingFor(task, now) > 0 ? 'finishing' : 'nothingRecorded'
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}
