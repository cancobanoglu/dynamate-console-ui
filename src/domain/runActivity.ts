/**
 * Turns the activity records of a run into steps a person can follow: what the agent
 * read, changed, ran, said and asked. It reads the records' own fields, not the sentence
 * the backend makes of them, so the console decides how a step is worded.
 */
import type { LogAction, SSELogEvent } from '../types'
import type { ChangedFile } from './unifiedDiff'

export type StepKind =
  | 'platform'
  | 'read'
  | 'edit'
  | 'command'
  | 'search'
  | 'tool'
  | 'note'
  | 'question'
  | 'answer'
  | 'finished'
  | 'failed'

export interface ActivityStep {
  id: string
  kind: StepKind
  action: LogAction
  /** The file, command, message or tool the step is about; empty when its kind says it all. */
  subject: string
  at: string
  /** Seconds since the first record of the run. */
  elapsedSeconds: number
}

export type StepGroup = 'all' | 'edits' | 'commands' | 'messages'

const GROUPS: Record<Exclude<StepGroup, 'all'>, StepKind[]> = {
  edits: ['edit'],
  commands: ['command'],
  messages: ['note', 'question', 'answer'],
}

type Detail = Record<string, unknown>
type Meaning = Pick<ActivityStep, 'kind' | 'subject'>

/** What the platform's records mean, and which of their fields says it: the first that is filled. */
const RECORDS: Partial<Record<LogAction, { kind: StepKind; fields: string[] }>> = {
  agent_progress: { kind: 'note', fields: ['message'] },
  checkpoint_created: { kind: 'question', fields: ['question'] },
  checkpoint_answered: { kind: 'answer', fields: ['answer'] },
  task_completed: { kind: 'finished', fields: ['summary', 'output'] },
  task_failed: { kind: 'failed', fields: ['error', 'summary'] },
  task_error: { kind: 'failed', fields: ['error'] },
}

/** The tools all CLI adapters name alike, and which field says what they worked on. */
const TOOLS: Record<string, { kind: StepKind; field: string }> = {
  Read: { kind: 'read', field: 'file' },
  Edit: { kind: 'edit', field: 'file' },
  Write: { kind: 'edit', field: 'file' },
  MultiEdit: { kind: 'edit', field: 'file' },
  Bash: { kind: 'command', field: 'command' },
  Glob: { kind: 'search', field: 'pattern' },
  Grep: { kind: 'search', field: 'pattern' },
  LS: { kind: 'search', field: 'path' },
}

export function stepsOf(events: SSELogEvent[]): ActivityStep[] {
  const workspace = workspaceIn(events)
  const start = events.length > 0 ? Date.parse(events[0].timestamp) : 0
  return events.map((event, index) => {
    const { kind, subject } = meaningOf(event.action, event.detail ?? {})
    return {
      id: `${index}-${event.timestamp}`,
      kind,
      action: event.action,
      subject: withoutFolder(subject, workspace),
      at: event.timestamp,
      elapsedSeconds: Math.round((Date.parse(event.timestamp) - start) / 1000),
    }
  })
}

export function stepsIn(steps: ActivityStep[], group: StepGroup): ActivityStep[] {
  return group === 'all' ? steps : steps.filter((step) => GROUPS[group].includes(step.kind))
}

/** The change a step made, if the file it names is among the changed ones. */
export function changedFileNamed(subject: string, files: ChangedFile[]): ChangedFile | undefined {
  return files.find((file) => subject === file.path || (subject.startsWith('/') && subject.endsWith(`/${file.path}`)))
}

function meaningOf(action: LogAction, detail: Detail): Meaning {
  if (action === 'agent_tool_use') return toolUse(detail)
  const record = RECORDS[action]
  if (!record) return { kind: 'platform', subject: '' }
  return { kind: record.kind, subject: record.fields.map((field) => text(detail[field])).find(Boolean) ?? '' }
}

function toolUse(detail: Detail): Meaning {
  const name = text(detail.tool)
  const known = TOOLS[name]
  if (known) return { kind: known.kind, subject: text(detail[known.field]) }
  const [, server, action] = /^mcp__(.+?)__(.+)$/.exec(name) ?? []
  return { kind: 'tool', subject: server ? `${server}: ${action}` : name }
}

/** The folder this run worked in; it is thrown away afterwards and says nothing to a reader. */
function workspaceIn(events: SSELogEvent[]): string {
  return text(events.find((event) => event.action === 'workspace_ready')?.detail?.path)
}

function withoutFolder(subject: string, folder: string): string {
  return folder ? subject.replaceAll(`${folder}/`, '').replaceAll(folder, '.') : subject
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
