import { describe, expect, it } from 'vitest'
import { finishingFor, isOver, openingTab, rereadAfter } from './taskProgress'
import type { Task } from '../types'

const NOW = Date.parse('2026-12-29T10:00:00Z')

function task(over: Partial<Task>): Task {
  return {
    id: 't-1',
    title: 'Add a health endpoint',
    status: 'running',
    kind: 'coding',
    source: 'api',
    branch_from: 'main',
    created_at: '2026-12-29T09:50:00Z',
    ...over,
  }
}

describe('isOver', () => {
  it('is true once nothing more will be run for the task', () => {
    const over = (['done', 'failed', 'cancelled'] as const).map((status) => isOver(task({ status })))
    const open = (['pending', 'running', 'waiting_human'] as const).map((status) => isOver(task({ status })))

    expect(over).toEqual([true, true, true])
    expect(open).toEqual([false, false, false])
  })
})

describe('rereadAfter', () => {
  it('keeps an eye on a task that is under way', () => {
    expect(rereadAfter(task({ status: 'waiting_human' }), NOW)).toBe(15_000)
  })

  // The agent reports its result first; the platform then adds the changes, the branch and the pull request.
  it('reads a task again shortly after it ended, for what the platform still adds', () => {
    expect(rereadAfter(task({ status: 'done', completed_at: '2026-12-29T09:59:50Z' }), NOW)).toBe(5_000)
  })

  it('leaves a task alone that ended a while ago', () => {
    expect(rereadAfter(task({ status: 'done', completed_at: '2026-12-29T09:57:00Z' }), NOW)).toBe(false)
    expect(rereadAfter(task({ status: 'failed', completed_at: null }), NOW)).toBe(false)
  })
})

describe('finishingFor', () => {
  it('says how long the platform may still add to a task that just ended', () => {
    expect(finishingFor(task({ status: 'done', completed_at: '2026-12-29T09:59:50Z' }), NOW)).toBe(110_000)
    expect(finishingFor(task({ status: 'failed', completed_at: '2026-12-29T09:59:50Z' }), NOW)).toBe(110_000)
  })

  it('is over for a task that ended a while ago, and has not begun for one under way', () => {
    expect(finishingFor(task({ status: 'done', completed_at: '2026-12-29T09:57:00Z' }), NOW)).toBe(0)
    expect(finishingFor(task({ status: 'running' }), NOW)).toBe(0)
  })
})

describe('openingTab', () => {
  it('opens a running task on what is happening and an ended one on its outcome', () => {
    expect(openingTab(task({ status: 'running' }))).toBe('activity')
    expect(openingTab(task({ status: 'pending' }))).toBe('activity')
    expect(openingTab(task({ status: 'done' }))).toBe('overview')
    expect(openingTab(task({ status: 'failed' }))).toBe('overview')
  })
})
