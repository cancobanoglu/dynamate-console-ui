import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeEventSource, stubEventSource } from '../../test/eventSource'
import { useTaskLog } from './useTaskLog'

const note = (message: string, second = 0) => ({
  type: 'log',
  action: 'agent_progress',
  label: message,
  detail: { message },
  timestamp: `2026-12-02T10:00:0${second}Z`,
})

beforeEach(stubEventSource)
afterEach(() => vi.unstubAllGlobals())

describe('useTaskLog', () => {
  it('collects the events of the task as they arrive', () => {
    const { result } = renderHook(() => useTaskLog('task-1'))

    expect(FakeEventSource.latest().url).toMatch(/\/v1\/tasks\/task-1\/logs$/)
    FakeEventSource.latest().emit(note('Cloning', 1), note('Testing', 2))

    expect(result.current.events.map((event) => event.label)).toEqual(['Cloning', 'Testing'])
  })

  it('takes an event that is sent twice only once', () => {
    const { result } = renderHook(() => useTaskLog('task-1'))

    FakeEventSource.latest().emit(note('Cloning', 1), note('Cloning', 1))

    expect(result.current.events).toHaveLength(1)
  })

  it('keeps a single connection while its caller re-renders with new callbacks', () => {
    const { rerender } = renderHook(() => useTaskLog('task-1', { onStatus: () => {} }))

    rerender()

    expect(FakeEventSource.instances).toHaveLength(1)
    expect(FakeEventSource.open()).toHaveLength(1)
  })

  it('reports the status to the latest callback', () => {
    const first = vi.fn()
    const latest = vi.fn()
    const { rerender } = renderHook(({ onStatus }) => useTaskLog('task-1', { onStatus }), {
      initialProps: { onStatus: first },
    })
    rerender({ onStatus: latest })

    FakeEventSource.latest().emit({ type: 'status', status: 'done', timestamp: 'now' })

    expect(latest).toHaveBeenCalledWith('done')
    expect(first).not.toHaveBeenCalled()
  })

  it('tells where the connection stands, from opening it to the end of the task', () => {
    const onEnd = vi.fn()
    const { result } = renderHook(() => useTaskLog('task-1', { onEnd }))
    expect(result.current.state).toBe('connecting')

    FakeEventSource.latest().open()
    expect(result.current.state).toBe('live')
    expect(onEnd).not.toHaveBeenCalled()

    FakeEventSource.latest().emit({ type: 'done', status: 'done' })
    expect(result.current.state).toBe('ended')
    expect(onEnd).toHaveBeenCalledOnce()
    expect(FakeEventSource.latest().closed).toBe(true)
  })

  describe('when the connection breaks off', () => {
    beforeEach(() => void vi.useFakeTimers())
    afterEach(() => void vi.useRealTimers())
    const pass = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

    it('says so, connects again and goes on without repeating what it has', () => {
      const { result } = renderHook(() => useTaskLog('task-1'))
      FakeEventSource.latest().open()
      FakeEventSource.latest().emit(note('Cloning', 1))

      FakeEventSource.latest().fail()
      expect(result.current.state).toBe('lost')
      expect(FakeEventSource.open()).toHaveLength(0)

      pass(2_000)
      FakeEventSource.latest().open()
      FakeEventSource.latest().emit(note('Cloning', 1), note('Testing', 2)) // it starts from the beginning

      expect(FakeEventSource.open()).toHaveLength(1)
      expect(result.current.state).toBe('live')
      expect(result.current.events.map((event) => event.label)).toEqual(['Cloning', 'Testing'])
    })

    it('waits longer each time the platform stays away', () => {
      renderHook(() => useTaskLog('task-1'))
      FakeEventSource.latest().fail()
      pass(2_000)
      expect(FakeEventSource.instances).toHaveLength(2)

      FakeEventSource.latest().fail()
      pass(2_000)
      expect(FakeEventSource.instances).toHaveLength(2)
      pass(2_000)
      expect(FakeEventSource.instances).toHaveLength(3)
    })

    it('does not connect again once its caller is gone', () => {
      const { unmount } = renderHook(() => useTaskLog('task-1'))
      FakeEventSource.latest().fail()

      unmount()
      pass(60_000)

      expect(FakeEventSource.instances).toHaveLength(1)
    })
  })
})
