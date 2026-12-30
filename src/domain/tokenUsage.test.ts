import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RunMetrics } from '../types'
import { usageByDay, usageInMonth, type EndedRun } from './tokenUsage'

const METRICS: RunMetrics = {
  cli: 'claude_code',
  cli_version: null,
  model: null,
  model_endpoint: null,
  ending: 'completed',
  duration_seconds: 10,
  turns: 2,
  input_tokens: null,
  output_tokens: null,
}

function ran(completed_at: string | null, input_tokens: number | null, output_tokens: number | null): EndedRun {
  return { completed_at, run_metrics: { ...METRICS, input_tokens, output_tokens } }
}

// Three hours ahead of UTC, in which the platform writes its times.
beforeEach(() => {
  vi.stubEnv('TZ', 'Europe/Istanbul')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('usageInMonth', () => {
  const december = new Date(2026, 11, 30, 13)

  it('adds up what the runs that ended in the month sent and received', () => {
    const runs = [ran('2026-12-30T08:00:00Z', 1000, 20), ran('2026-12-07T08:00:00Z', 500, 5)]

    expect(usageInMonth(december, runs)).toEqual({ input: 1500, output: 25, unreported: 0 })
  })

  it('takes the month from the reader’s own clock', () => {
    const runs = [
      ran('2026-11-30T20:59:59Z', 1, 0), // 23:59:59 on 30 November
      ran('2026-11-30T21:00:00Z', 10, 0), // midnight, 1 December
      ran('2026-12-31T20:59:59Z', 100, 0), // 23:59:59 on 31 December
      ran('2026-12-31T21:00:00Z', 1000, 0), // midnight, 1 January
    ]

    expect(usageInMonth(december, runs).input).toBe(110)
  })

  it('leaves out the same month of another year', () => {
    expect(usageInMonth(december, [ran('2025-12-15T08:00:00Z', 1000, 20)]).input).toBe(0)
  })

  it('counts the runs that did not report their tokens instead of taking them for free', () => {
    const runs = [
      ran('2026-12-30T08:00:00Z', 1000, 20),
      ran('2026-12-29T08:00:00Z', null, null),
      ran('2026-12-28T08:00:00Z', 300, null),
      ran('2026-11-28T08:00:00Z', null, null),
    ]

    expect(usageInMonth(december, runs)).toEqual({ input: 1300, output: 20, unreported: 2 })
  })

  it('leaves out a task whose CLI never ran, and one that has not ended', () => {
    const runs: EndedRun[] = [{ completed_at: '2026-12-30T08:00:00Z', run_metrics: null }, ran(null, 1000, 20)]

    expect(usageInMonth(december, runs)).toEqual({ input: 0, output: 0, unreported: 0 })
  })
})

describe('usageByDay', () => {
  const now = new Date(2026, 11, 30, 13)

  it('gives every one of the last days, oldest first and today last', () => {
    const days = usageByDay(now, 3, [])

    expect(days).toEqual([
      { day: new Date(2026, 11, 28), tokens: 0 },
      { day: new Date(2026, 11, 29), tokens: 0 },
      { day: new Date(2026, 11, 30), tokens: 0 },
    ])
  })

  it('puts what a run sent and received on the day it ended where the reader is', () => {
    const runs = [
      ran('2026-12-29T22:40:01Z', 1000, 20), // 01:40 on the 30th in Istanbul
      ran('2026-12-30T08:00:00Z', 100, 3),
      ran('2026-12-29T08:00:00Z', 7, null),
      ran('2026-12-27T08:00:00Z', 9999, 9), // before the days asked for
    ]

    expect(usageByDay(now, 3, runs).map(({ tokens }) => tokens)).toEqual([0, 7, 1123])
  })

  it('goes back over the start of a month', () => {
    const [first] = usageByDay(new Date(2027, 0, 3), 7, [])

    expect(first.day).toEqual(new Date(2026, 11, 28))
  })
})
