/** What the agents' runs used in tokens, counted from the tasks' own records. */
import type { Task } from '../types'

export type EndedRun = Pick<Task, 'completed_at' | 'run_metrics'>

export interface TokenUsage {
  input: number
  output: number
  /** Runs whose CLI did not report all its tokens; what they used is missing from the sums. */
  unreported: number
}

export interface DayOfUsage {
  /** The day's midnight, by the reader's own clock. */
  day: Date
  tokens: number
}

/** What the runs that ended in that calendar month used, by the reader's own clock; the platform writes UTC. */
export function usageInMonth(month: Date, runs: EndedRun[]): TokenUsage {
  const start = new Date(month.getFullYear(), month.getMonth())
  const end = new Date(month.getFullYear(), month.getMonth() + 1)
  return usageBetween(start, end, runs)
}

/** What was used on each of the last `count` days, oldest first and the day of `now` last. */
export function usageByDay(now: Date, count: number, runs: EndedRun[]): DayOfUsage[] {
  return Array.from({ length: count }, (_, i) => {
    const day = daysAfter(now, i + 1 - count)
    const { input, output } = usageBetween(day, daysAfter(day, 1), runs)
    return { day, tokens: input + output }
  })
}

function usageBetween(start: Date, end: Date, runs: EndedRun[]): TokenUsage {
  const usage: TokenUsage = { input: 0, output: 0, unreported: 0 }
  for (const { completed_at, run_metrics } of runs) {
    if (!completed_at || !run_metrics) continue
    const endedAt = Date.parse(completed_at)
    if (endedAt < start.getTime() || endedAt >= end.getTime()) continue

    const { input_tokens, output_tokens } = run_metrics
    usage.input += input_tokens ?? 0
    usage.output += output_tokens ?? 0
    if (input_tokens == null || output_tokens == null) usage.unreported += 1
  }
  return usage
}

/** By the calendar, not by 24 hours: a day on which the clocks change is longer or shorter. */
function daysAfter(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}
