import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tasksApi } from '../../lib/api'
import { renderWithProviders } from '../../test/render'
import type { Task } from '../../types'
import { UsageTab } from './UsageTab'

vi.mock('../../lib/api', () => ({ tasksApi: { list: vi.fn() } }))

const tasks = vi.mocked(tasksApi)

let lastId = 0

function ran(completed_at: string, input_tokens: number | null, output_tokens: number | null): Task {
  lastId += 1
  return {
    id: `t-${lastId}`,
    title: `Task ${lastId}`,
    status: 'done',
    kind: 'coding',
    source: 'console',
    branch_from: 'main',
    created_at: completed_at,
    completed_at,
    run_metrics: {
      cli: 'claude_code',
      cli_version: null,
      model: null,
      model_endpoint: null,
      ending: 'completed',
      duration_seconds: 10,
      turns: 2,
      input_tokens,
      output_tokens,
    },
  }
}

function listed(items: Task[]) {
  tasks.list.mockImplementation(async ({ limit = 50, offset = 0 } = {}) => ({
    items: items.slice(offset, offset + limit),
    total: items.length,
  }))
}

/** Text that a line of the tab says, however it is split over elements. */
function line(text: string) {
  return screen.findByText((_, element) => element?.tagName === 'P' && element.textContent === text)
}

const days = () => screen.getAllByRole('listitem').map((day) => day.textContent)

beforeEach(() => {
  vi.stubEnv('TZ', 'Europe/Istanbul')
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-30T10:00:00Z') }) // a Wednesday
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('UsageTab', () => {
  it('shows what the runs of this month used, sent and received apart', async () => {
    listed([
      ran('2026-12-30T08:00:00Z', 186_540, 918),
      ran('2026-12-07T08:00:00Z', 64_386, 707),
      ran('2026-11-07T08:00:00Z', 900_000, 900),
    ])

    renderWithProviders(<UsageTab />)

    expect(await line('252.6K tokens used in December')).toBeInTheDocument()
    expect(screen.getByText('250.9K in · 1.6K out')).toBeInTheDocument()
  })

  it('shows the last seven days under their own names, today last', async () => {
    listed([ran('2026-12-30T08:00:00Z', 1500, 0), ran('2026-12-28T08:00:00Z', 4000, 200)])

    renderWithProviders(<UsageTab />)

    await line('5.7K tokens used in December')
    expect(days()).toEqual([
      'Thu: 0 tokens',
      'Fri: 0 tokens',
      'Sat: 0 tokens',
      'Sun: 0 tokens',
      'Mon: 4.2K tokens',
      'Tue: 0 tokens',
      'Wed: 1.5K tokens',
    ])
    expect(screen.getByText('Peak:')).toHaveTextContent('Peak: 4.2K')
    expect(screen.getByText('Today:')).toHaveTextContent('Today: 1.5K')
  })

  it('counts every task, also those beyond the first page', async () => {
    listed(Array.from({ length: 250 }, () => ran('2026-12-10T08:00:00Z', 100, 0)))

    renderWithProviders(<UsageTab />)

    expect(await line('25K tokens used in December')).toBeInTheDocument()
  })

  it('says how many runs are missing from the sum because they did not report', async () => {
    listed([ran('2026-12-30T08:00:00Z', 1000, 0), ran('2026-12-29T08:00:00Z', null, null)])

    renderWithProviders(<UsageTab />)

    expect(await line('Token counts are missing for 1 run, so the real total may be higher.')).toBeInTheDocument()
  })

  it('speaks of several missing runs in the plural', async () => {
    listed([ran('2026-12-30T08:00:00Z', null, null), ran('2026-12-29T08:00:00Z', null, null)])

    renderWithProviders(<UsageTab />)

    expect(await line('Token counts are missing for 2 runs, so the real total may be higher.')).toBeInTheDocument()
  })

  it('does not speak of missing runs when all reported', async () => {
    listed([ran('2026-12-30T08:00:00Z', 1000, 0)])

    renderWithProviders(<UsageTab />)

    await line('1K tokens used in December')
    expect(screen.queryByText(/missing/)).not.toBeInTheDocument()
  })

  it('shows a month without a run as zero', async () => {
    listed([])

    renderWithProviders(<UsageTab />)

    expect(await line('0 tokens used in December')).toBeInTheDocument()
    expect(days()).toHaveLength(7)
  })

  it('names what it does not count, and claims no quota', async () => {
    listed([ran('2026-12-30T08:00:00Z', 1000, 0)])

    renderWithProviders(<UsageTab />)

    expect(await screen.findByText(/Ask Dynamate .* not included/)).toBeInTheDocument()
    expect(screen.queryByText(/%|Resets/)).not.toBeInTheDocument()
  })

  it('shows no figure when the tasks cannot be read', async () => {
    tasks.list.mockRejectedValue(new Error('down'))

    renderWithProviders(<UsageTab />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Token usage could not be read.')
    expect(screen.queryByText(/tokens used in/)).not.toBeInTheDocument()
  })
})
