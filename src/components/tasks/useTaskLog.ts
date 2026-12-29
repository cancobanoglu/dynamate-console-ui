import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { SSE_BASE } from '../../lib/api'
import type { SSEEvent, SSELogEvent, TaskStatus } from '../../types'

/** lost: the connection broke off before the task ended; it is being opened again. */
export type TaskLogState = 'connecting' | 'live' | 'ended' | 'lost'

export interface TaskLog {
  events: SSELogEvent[]
  state: TaskLogState
}

interface TaskLogCallbacks {
  onStatus?: (status: TaskStatus) => void
  /** The task has come to its end; the stream tells nothing after this. */
  onEnd?: () => void
}

const FIRST_RETRY_MS = 2_000
const LONGEST_RETRY_MS = 30_000

/**
 * Follows a task's activity log live for as long as its caller is mounted, over one
 * connection at a time. A new connection tells the log from its beginning; what is known
 * already is not taken twice. For another task, mount the caller anew (`key`): the events
 * are kept until then.
 */
export function useTaskLog(taskId: string, { onStatus, onEnd }: TaskLogCallbacks = {}): TaskLog {
  const [events, setEvents] = useState<SSELogEvent[]>([])
  const [state, setState] = useState<TaskLogState>('connecting')
  const seen = useRef(new Set<string>())

  const add = useCallback((event: SSELogEvent) => {
    const key = `${event.action}:${event.timestamp}`
    if (seen.current.has(key)) return
    seen.current.add(key)
    setEvents((known) => [...known, event])
  }, [])

  // Callers pass inline callbacks; reading them through effect events keeps
  // the connection from being torn down and reopened on every re-render.
  const reportStatus = useEffectEvent((status: TaskStatus) => onStatus?.(status))
  const reportEnd = useEffectEvent(() => onEnd?.())

  useEffect(() => {
    let source: EventSource
    let retry: ReturnType<typeof setTimeout> | undefined
    let retryIn = FIRST_RETRY_MS

    const connect = () => {
      source = new EventSource(`${SSE_BASE}/v1/tasks/${taskId}/logs`)
      source.onopen = () => {
        retryIn = FIRST_RETRY_MS
        setState('live')
      }
      source.onmessage = (message) => {
        const event = parsed(message.data)
        switch (event?.type) {
          case 'log':
            add(event)
            break
          case 'status':
            reportStatus(event.status)
            break
          case 'done':
            reportStatus(event.status)
            reportEnd()
            setState('ended')
            source.close()
            break
          case 'error':
            setState('ended')
            source.close()
            break
        }
      }
      source.onerror = () => {
        source.close()
        setState('lost')
        retry = setTimeout(connect, retryIn)
        retryIn = Math.min(retryIn * 2, LONGEST_RETRY_MS)
      }
    }
    connect()

    return () => {
      clearTimeout(retry)
      source.close()
    }
  }, [taskId, add])

  return { events, state }
}

function parsed(data: string): SSEEvent | null {
  try {
    return JSON.parse(data) as SSEEvent
  } catch {
    return null
  }
}
