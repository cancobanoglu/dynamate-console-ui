import { useEffect, useEffectEvent, useRef, useState, useCallback } from 'react'
import { Copy, Check, ArrowDown } from 'lucide-react'
import { cn, formatLogTimestamp } from '../../lib/utils'
import { SSE_BASE } from '../../lib/api'
import type { SSEEvent, SSELogEvent, TaskStatus } from '../../types'

interface LogStreamProps {
  taskId: string
  onStatusChange?: (status: TaskStatus) => void
  onResult?: (result: Record<string, unknown>) => void
}

function getActionColor(action: string): string {
  switch (action) {
    case 'task_started':
      return '#60A5FA'
    case 'workspace_preparing':
    case 'workspace_ready':
      return '#6B7280'
    case 'agent_running':
      return '#60A5FA'
    case 'agent_progress':
      return '#E5E7EB'
    case 'agent_tool_use':
      return '#A78BFA'
    case 'checkpoint_created':
    case 'checkpoint_timeout':
      return '#FCD34D'
    case 'checkpoint_answered':
      return '#4ADE80'
    case 'task_completed':
      return '#4ADE80'
    case 'task_failed':
    case 'task_error':
      return '#F87171'
    case 'intake_rule_matched':
      return '#34D399'
    case 'intake_llm_classified':
      return '#60A5FA'
    case 'intake_clarification_requested':
      return '#FCD34D'
    case 'intake_clarification_answered':
      return '#4ADE80'
    default:
      return '#9CA3AF'
  }
}

function formatDetail(action: string, detail: Record<string, unknown> | null): string | null {
  if (!detail) return null
  if (action === 'agent_progress' && detail.message) return detail.message as string
  if (action === 'checkpoint_created' && detail.question) return `Question: ${detail.question}`
  if (action === 'checkpoint_answered' && detail.answer) return `Answer: ${detail.answer}`
  if (action === 'task_completed') {
    const parts: string[] = []
    if (detail.summary) parts.push(detail.summary as string)
    if (detail.mr_url) parts.push(`MR: ${detail.mr_url}`)
    return parts.length > 0 ? parts.join(' · ') : null
  }
  if ((action === 'task_failed' || action === 'task_error') && detail.error) {
    return detail.error as string
  }
  if (action === 'intake_rule_matched' && detail.rule_name) {
    return `🎯 Rule matched: ${detail.rule_name}`
  }
  if (action === 'intake_llm_classified') {
    const confidence = detail.confidence != null
      ? ` (${Math.round((detail.confidence as number) * 100)}%)`
      : ''
    return `🤖 LLM classified${confidence}`
  }
  if (action === 'intake_clarification_requested') {
    return '💬 Clarification requested via Slack'
  }
  if (action === 'intake_clarification_answered') {
    return '✅ User responded via Slack'
  }
  return null
}

function formatActionLabel(action: string): string {
  return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Each task gets its own mount, so it starts with an empty log and a fresh connection. */
export function LogStream(props: LogStreamProps) {
  return <TaskLogStream key={props.taskId} {...props} />
}

function TaskLogStream({ taskId, onStatusChange, onResult }: LogStreamProps) {
  const [logs, setLogs] = useState<SSELogEvent[]>([])
  const [connected, setConnected] = useState(false)
  const [streamEnded, setStreamEnded] = useState(false)
  const [autoScroll, setAutoScroll] = useState(true)
  const [copied, setCopied] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const seenTimestamps = useRef(new Set<string>())

  const addLog = useCallback((log: SSELogEvent) => {
    const key = `${log.action}:${log.timestamp}`
    if (seenTimestamps.current.has(key)) return
    seenTimestamps.current.add(key)
    setLogs((prev) => [...prev, log])
  }, [])

  // Parents pass inline callbacks; reading them through effect events keeps
  // the connection from being torn down and reopened on every re-render.
  const reportStatus = useEffectEvent((status: TaskStatus) => onStatusChange?.(status))
  const reportResult = useEffectEvent((result: Record<string, unknown>) => onResult?.(result))

  useEffect(() => {
    const es = new EventSource(`${SSE_BASE}/v1/tasks/${taskId}/logs`)

    es.onopen = () => setConnected(true)

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as SSEEvent

        switch (data.type) {
          case 'log':
            addLog(data)
            break

          case 'status':
            reportStatus(data.status)
            if (data.result) reportResult(data.result)
            break

          case 'done':
            reportStatus(data.status as TaskStatus)
            setStreamEnded(true)
            es.close()
            break

          case 'error':
            setStreamEnded(true)
            es.close()
            break
        }
      } catch {
        // ignore parse errors
      }
    }

    es.onerror = () => {
      setConnected(false)
      es.close()
    }

    return () => es.close()
  }, [taskId, addLog])

  useEffect(() => {
    if (autoScroll && bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [logs, autoScroll])

  const handleScroll = () => {
    if (!containerRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 40
    setAutoScroll(isAtBottom)
  }

  const copyLogs = () => {
    const text = logs
      .map((l) => {
        const display = l.label ?? formatDetail(l.action, l.detail)
        return `[${formatLogTimestamp(l.timestamp)}] [${l.action}]${display ? ` ${display}` : ''}`
      })
      .join('\n')
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <span className="text-label text-text-secondary">Live Logs</span>
          {!streamEnded && connected && (
            <span className="flex items-center gap-1.5 bg-red-950/80 border border-red-800/60 text-red-400 text-[10px] font-bold tracking-widest uppercase px-2 py-0.5 rounded">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500" />
              </span>
              Live
            </span>
          )}
          {!streamEnded && !connected && (
            <span className="text-[11px] text-text-muted">Connecting...</span>
          )}
          {streamEnded && (
            <span className="text-[11px] text-text-muted">Stream ended</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoScroll((v) => !v)}
            className={cn(
              'flex items-center gap-1 text-[12px] px-2 py-1 rounded transition-colors',
              autoScroll
                ? 'bg-bg text-text-primary'
                : 'text-text-muted hover:text-text-secondary'
            )}
          >
            <ArrowDown size={12} />
            Auto-scroll
          </button>
          <button
            onClick={copyLogs}
            className="flex items-center gap-1 text-[12px] text-text-muted hover:text-text-secondary transition-colors px-2 py-1 rounded"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto bg-accent-black p-4"
      >
        {logs.length === 0 ? (
          <div className="flex items-center gap-2 text-[13px] font-mono text-gray-500">
            {streamEnded ? (
              'No logs recorded.'
            ) : (
              <>
                <span>Waiting for logs</span>
                <span className="inline-flex gap-0.5">
                  <span className="w-1 h-1 rounded-full bg-gray-600 animate-bounce [animation-delay:0ms]" />
                  <span className="w-1 h-1 rounded-full bg-gray-600 animate-bounce [animation-delay:150ms]" />
                  <span className="w-1 h-1 rounded-full bg-gray-600 animate-bounce [animation-delay:300ms]" />
                </span>
              </>
            )}
          </div>
        ) : (
          <>
            {logs.map((log, i) => {
              const display = log.label ?? formatDetail(log.action, log.detail)
              return (
                <div key={`${log.action}-${log.timestamp}-${i}`} className="log-line text-gray-200">
                  <span className="text-gray-500 select-none mr-2">
                    {formatLogTimestamp(log.timestamp)}
                  </span>
                  <span
                    className="mr-2 font-medium"
                    style={{ color: getActionColor(log.action) }}
                  >
                    [{formatActionLabel(log.action)}]
                  </span>
                  {display && (
                    <span className="text-gray-300">{display}</span>
                  )}
                </div>
              )
            })}
            {!streamEnded && connected && (
              <div className="log-line">
                <span className="inline-block w-[7px] h-[13px] bg-gray-400 opacity-80 animate-pulse ml-px align-text-bottom" />
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}
