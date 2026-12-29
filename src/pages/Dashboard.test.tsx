import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { agentsApi, projectsApi, setupApi, tasksApi } from '../lib/api'
import { renderWithProviders } from '../test/render'
import type { Task, TaskStatus } from '../types'
import { Dashboard } from './Dashboard'

vi.mock('../lib/api', () => ({
  tasksApi: { list: vi.fn() },
  agentsApi: { list: vi.fn() },
  setupApi: { getStatus: vi.fn() },
  projectsApi: { list: vi.fn() },
}))

const tasks = vi.mocked(tasksApi)

const NOW = new Date('2026-12-30T10:00:00Z')

let lastId = 0

function task(status: TaskStatus, over: Partial<Task> = {}): Task {
  lastId += 1
  return {
    id: `t-${lastId}`,
    title: `Task ${lastId}`,
    status,
    kind: 'coding',
    source: 'console',
    branch_from: 'main',
    created_at: '2026-12-16T09:00:00Z',
    ...over,
  }
}

function ended(status: 'done' | 'failed', completed_at: string): Task {
  return task(status, { completed_at })
}

/** The platform's task list: filtered by status, with the total beside a page of items. */
function listed(items: Task[], totals: Partial<Record<TaskStatus, number>> = {}) {
  tasks.list.mockImplementation(async (params) => {
    const matching = items.filter((item) => !params?.status || item.status === params.status)
    const total = totals[params?.status as TaskStatus] ?? matching.length
    return { items: matching, total }
  })
}

async function card(title: string) {
  const heading = await screen.findByText(title, { selector: 'p, h2' })
  return within(heading.closest<HTMLElement>('.card')!)
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  // recharts measures its box, which jsdom cannot.
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    unobserve() {}
    disconnect() {}
  })
  listed([])
  vi.mocked(agentsApi.list).mockResolvedValue({ items: [], total: 3 })
  vi.mocked(projectsApi.list).mockResolvedValue({ items: [], total: 0 })
  vi.mocked(setupApi.getStatus).mockRejectedValue(new Error('not asked for here'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Dashboard: the figures on the cards', () => {
  it('compares the tasks completed in the last seven days with the seven before', async () => {
    listed([
      ended('done', '2026-12-29T09:00:00Z'),
      ended('done', '2026-12-28T09:00:00Z'),
      ended('done', '2026-12-27T09:00:00Z'),
      ended('done', '2026-12-20T09:00:00Z'),
      ended('done', '2026-12-19T09:00:00Z'),
    ])

    renderWithProviders(<Dashboard />)

    const completed = await card('Completed')
    expect(await completed.findByText('+50%')).toBeInTheDocument()
    expect(completed.getByText('vs prior 7 days')).toBeInTheDocument()
  })

  it('shows no change where there is no earlier week to compare with', async () => {
    listed([ended('done', '2026-12-29T09:00:00Z')])

    renderWithProviders(<Dashboard />)

    const completed = await card('Completed')
    expect(await completed.findByText('1')).toBeInTheDocument()
    expect(completed.queryByText(/%/)).not.toBeInTheDocument()
  })

  it('colours a rise in failed tasks like a fall in completed ones, and the other way round', async () => {
    const toneOf = async (title: string, change: string) =>
      (await (await card(title)).findByText(change)).className

    listed([
      ended('failed', '2026-12-29T09:00:00Z'),
      ended('failed', '2026-12-28T09:00:00Z'),
      ended('failed', '2026-12-20T09:00:00Z'),
      ended('done', '2026-12-20T09:00:00Z'),
    ])
    const { unmount } = renderWithProviders(<Dashboard />)
    const badNews = await toneOf('Completed', '-100%')
    expect(await toneOf('Failed', '+100%')).toBe(badNews)
    unmount()

    listed([
      ended('failed', '2026-12-20T09:00:00Z'),
      ended('done', '2026-12-29T09:00:00Z'),
      ended('done', '2026-12-28T09:00:00Z'),
      ended('done', '2026-12-20T09:00:00Z'),
    ])
    renderWithProviders(<Dashboard />)
    const goodNews = await toneOf('Completed', '+100%')
    expect(await toneOf('Failed', '-100%')).toBe(goodNews)
    expect(goodNews).not.toBe(badNews)
  })

  it('claims no change for active tasks and agents: their past numbers are not kept', async () => {
    listed([task('running')])

    renderWithProviders(<Dashboard />)

    for (const title of ['Active Tasks', 'Active Agents']) {
      const figures = await card(title)
      expect(await figures.findByText(/^\d+$/)).toBeInTheDocument()
      expect(figures.queryByText(/%/)).not.toBeInTheDocument()
    }
  })

  it('counts every active task, also those beyond the page the platform returned', async () => {
    listed([task('running'), task('waiting_human')], { running: 70 })

    renderWithProviders(<Dashboard />)

    expect(await (await card('Active Tasks')).findByText('71')).toBeInTheDocument()
  })

  it('shows a dash, not a zero, for what the platform did not say', async () => {
    tasks.list.mockRejectedValue(new Error('unreachable'))
    vi.mocked(agentsApi.list).mockRejectedValue(new Error('unreachable'))

    renderWithProviders(<Dashboard />)

    for (const title of ['Active Tasks', 'Completed', 'Failed', 'Active Agents', 'Task Status Distribution']) {
      expect((await card(title)).getByText('—')).toBeInTheDocument()
    }
  })
})

describe('Dashboard: how tasks are spread over their states', () => {
  it('shows each state with its own count and share, a zero as a zero', async () => {
    listed([
      task('running'),
      ended('done', '2026-12-29T09:00:00Z'),
      ended('done', '2026-12-28T09:00:00Z'),
      ended('done', '2026-12-27T09:00:00Z'),
    ])

    renderWithProviders(<Dashboard />)

    const spread = await card('Task Status Distribution')
    expect(await spread.findByText('Active: 25%: 1')).toBeInTheDocument()
    expect(spread.getByText('Completed: 75%: 3')).toBeInTheDocument()
    expect(spread.getByText('Failed: 0%: 0')).toBeInTheDocument()
  })

  it('says so when there is no task to chart', async () => {
    renderWithProviders(<Dashboard />)

    const spread = await card('Task Status Distribution')
    expect(await spread.findByText('No active, completed or failed tasks yet')).toBeInTheDocument()
    expect(spread.queryByText(/%/)).not.toBeInTheDocument()
  })
})

describe('Dashboard: the recent tasks', () => {
  async function durationOf(title: string) {
    const row = (await screen.findByRole('link', { name: title })).closest('tr')!
    const columns = screen.getAllByRole('columnheader').map((header) => header.textContent)
    return within(row).getAllByRole('cell')[columns.indexOf('Duration')].textContent
  }

  it('shows how long each task took, or has been taking so far', async () => {
    listed([
      task('done', { title: 'Ended', started_at: '2026-12-30T08:00:00Z', completed_at: '2026-12-30T08:12:05Z' }),
      task('running', { title: 'Under way', started_at: '2026-12-30T09:58:00Z' }),
      task('pending', { title: 'Not started' }),
    ])

    renderWithProviders(<Dashboard />)

    expect(await durationOf('Ended')).toBe('12:05')
    expect(await durationOf('Under way')).toBe('2:00')
    expect(await durationOf('Not started')).toBe('—')
    expect(screen.queryByRole('columnheader', { name: 'Progress' })).not.toBeInTheDocument()
  })
})
