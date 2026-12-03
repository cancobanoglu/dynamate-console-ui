import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LogStream } from './LogStream'

/** Stands in for the browser's EventSource — the SSE boundary of the console. */
class FakeEventSource {
  static instances: FakeEventSource[] = []
  readonly url: string
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onerror: (() => void) | null = null
  closed = false

  constructor(url: string) {
    this.url = url
    FakeEventSource.instances.push(this)
  }

  close() {
    this.closed = true
  }

  emit(payload: unknown) {
    act(() => this.onmessage?.({ data: JSON.stringify(payload) }))
  }
}

const openConnections = () => FakeEventSource.instances.filter((source) => !source.closed)

const logEvent = (label: string) => ({
  type: 'log',
  action: 'agent_progress',
  label,
  detail: null,
  timestamp: `2026-12-02T10:00:00.${label.length}Z`,
})

beforeEach(() => {
  FakeEventSource.instances = []
  vi.stubGlobal('EventSource', FakeEventSource)
  Element.prototype.scrollIntoView = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('LogStream', () => {
  it('shows log lines as they arrive', () => {
    render(<LogStream taskId="task-1" />)

    FakeEventSource.instances[0].emit(logEvent('Running the test suite'))

    expect(screen.getByText('Running the test suite')).toBeInTheDocument()
  })

  it('keeps a single connection while the parent re-renders with new callbacks', () => {
    const { rerender } = render(<LogStream taskId="task-1" onStatusChange={() => {}} />)
    FakeEventSource.instances[0].emit(logEvent('Cloning repository'))

    rerender(<LogStream taskId="task-1" onStatusChange={() => {}} />)

    expect(FakeEventSource.instances).toHaveLength(1)
    expect(openConnections()).toHaveLength(1)
    expect(screen.getByText('Cloning repository')).toBeInTheDocument()
  })

  it('reports status changes to the latest callback the parent passed', () => {
    const first = vi.fn()
    const latest = vi.fn()
    const { rerender } = render(<LogStream taskId="task-1" onStatusChange={first} />)
    rerender(<LogStream taskId="task-1" onStatusChange={latest} />)

    FakeEventSource.instances.at(-1)!.emit({ type: 'status', status: 'running', timestamp: 'now' })

    expect(latest).toHaveBeenCalledWith('running')
    expect(first).not.toHaveBeenCalled()
  })

  it('starts a fresh stream when it is pointed at another task', () => {
    const { rerender } = render(<LogStream taskId="task-1" />)
    FakeEventSource.instances[0].emit(logEvent('Log from the first task'))

    rerender(<LogStream taskId="task-2" />)

    expect(FakeEventSource.instances[0].closed).toBe(true)
    expect(openConnections()).toHaveLength(1)
    expect(openConnections()[0].url).toMatch(/\/v1\/tasks\/task-2\/logs$/)
    expect(screen.queryByText('Log from the first task')).not.toBeInTheDocument()
  })
})
