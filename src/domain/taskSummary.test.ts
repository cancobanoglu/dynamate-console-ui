import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeOnPreviousWeek, countEndedOn, secondsTaken, sharesOf, type EndedTasks } from './taskSummary'

const NOW = Date.parse('2026-12-30T10:00:00Z')

function endedAt(...completedAt: string[]): EndedTasks['items'] {
  return completedAt.map((completed_at) => ({ created_at: completed_at, completed_at }))
}

/** A list the platform returned whole. */
function whole(items: EndedTasks['items']): EndedTasks {
  return { items, total: items.length }
}

describe('changeOnPreviousWeek', () => {
  it('compares the last seven days with the seven before them, in percent', () => {
    const lastWeek = endedAt('2026-12-29T09:00:00Z', '2026-12-27T09:00:00Z', '2026-12-24T09:00:00Z')
    const weekBefore = endedAt('2026-12-22T09:00:00Z', '2026-12-18T09:00:00Z')

    expect(changeOnPreviousWeek(whole([...lastWeek, ...weekBefore]), NOW)).toBe(50)
    expect(changeOnPreviousWeek(whole(weekBefore), NOW)).toBe(-100)
  })

  it('counts a task by the moment it ended, to the second, and leaves older ones out', () => {
    const ended = endedAt(
      '2026-12-23T10:00:01Z', // just inside the last seven days
      '2026-12-23T10:00:00Z', // seven days ago exactly: the week before
      '2026-12-16T10:00:01Z', // just inside the week before
      '2026-12-16T10:00:00Z' // older than both
    )

    expect(changeOnPreviousWeek(whole(ended), NOW)).toBe(-50)
  })

  it('rounds to a whole percent', () => {
    const ended = endedAt('2026-12-29T09:00:00Z', '2026-12-20T09:00:00Z', '2026-12-19T09:00:00Z', '2026-12-18T09:00:00Z')

    expect(changeOnPreviousWeek(whole(ended), NOW)).toBe(-67)
  })

  it('says nothing when no task ended in the week before: there is no percentage of zero', () => {
    expect(changeOnPreviousWeek(whole(endedAt('2026-12-29T09:00:00Z')), NOW)).toBeNull()
    expect(changeOnPreviousWeek(whole([]), NOW)).toBeNull()
  })

  it('leaves out a task without an end', () => {
    const ended = [...endedAt('2026-12-20T09:00:00Z'), { created_at: '2026-12-29T09:00:00Z', completed_at: null }]

    expect(changeOnPreviousWeek(whole(ended), NOW)).toBe(-100)
  })

  // The platform returns the 200 tasks created last, however many there are.
  it('says nothing when the list was cut off inside the two weeks it compares', () => {
    const ended = endedAt('2026-12-29T09:00:00Z', '2026-12-20T09:00:00Z')

    expect(changeOnPreviousWeek({ items: ended, total: 300 }, NOW)).toBeNull()
  })

  it('compares when the list was cut off before those two weeks', () => {
    const ended = endedAt('2026-12-29T09:00:00Z', '2026-12-20T09:00:00Z', '2026-12-10T09:00:00Z')

    expect(changeOnPreviousWeek({ items: ended, total: 300 }, NOW)).toBe(0)
  })
})

describe('countEndedOn', () => {
  // Three hours ahead of UTC, in which the platform writes its times.
  beforeEach(() => {
    vi.stubEnv('TZ', 'Europe/Istanbul')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('counts a task on the day it ended where the reader is, not on the day it was in UTC', () => {
    const { items } = whole(endedAt('2026-12-29T22:40:01Z')) // 01:40 on the 30th in Istanbul

    expect(countEndedOn(new Date(2026, 11, 30), items)).toBe(1)
    expect(countEndedOn(new Date(2026, 11, 29), items)).toBe(0)
  })

  it('counts from midnight to midnight, whatever time of day it is asked with', () => {
    const { items } = whole(
      endedAt(
        '2026-12-29T20:59:59Z', // 23:59:59 on the 29th
        '2026-12-29T21:00:00Z', // 00:00:00 on the 30th
        '2026-12-30T20:59:59Z', // 23:59:59 on the 30th
        '2026-12-30T21:00:00Z' // 00:00:00 on the 31st
      )
    )

    expect(countEndedOn(new Date(2026, 11, 30, 15, 45), items)).toBe(2)
  })

  it('leaves out a task without an end', () => {
    expect(countEndedOn(new Date(2026, 11, 30), [{ created_at: '2026-12-30T09:00:00Z', completed_at: null }])).toBe(0)
  })
})

describe('secondsTaken', () => {
  const started_at = '2026-12-30T09:50:00Z'

  it('runs from the start to the end of a task that is over', () => {
    expect(secondsTaken({ status: 'done', started_at, completed_at: '2026-12-30T09:52:05Z' }, NOW)).toBe(125)
    expect(secondsTaken({ status: 'cancelled', started_at, completed_at: '2026-12-30T09:50:30Z' }, NOW)).toBe(30)
  })

  it('runs until now for a task under way, also while it waits for a person', () => {
    expect(secondsTaken({ status: 'running', started_at }, NOW)).toBe(600)
    expect(secondsTaken({ status: 'waiting_human', started_at, completed_at: null }, NOW)).toBe(600)
  })

  it('is unknown for a task that never started, or that is over without a recorded end', () => {
    expect(secondsTaken({ status: 'pending', started_at: null }, NOW)).toBeNull()
    expect(secondsTaken({ status: 'cancelled', completed_at: '2026-12-30T09:52:05Z' }, NOW)).toBeNull()
    expect(secondsTaken({ status: 'failed', started_at, completed_at: null }, NOW)).toBeNull()
  })

  it('is never negative, when the clocks of the platform and the browser differ', () => {
    expect(secondsTaken({ status: 'running', started_at: '2026-12-30T10:00:03Z' }, NOW)).toBe(0)
  })
})

describe('sharesOf', () => {
  it('gives each count its share of the total, in whole percent', () => {
    expect(sharesOf({ active: 1, done: 5, failed: 2 })).toEqual({ active: 13, done: 63, failed: 25 })
  })

  it('gives a count of zero no share', () => {
    expect(sharesOf({ active: 0, done: 4, failed: 0 })).toEqual({ active: 0, done: 100, failed: 0 })
  })

  it('gives no shares when there is nothing to share out', () => {
    expect(sharesOf({ active: 0, done: 0, failed: 0 })).toEqual({ active: 0, done: 0, failed: 0 })
  })
})
