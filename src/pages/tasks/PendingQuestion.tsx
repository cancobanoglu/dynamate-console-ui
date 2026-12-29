import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Timer } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import { toast } from 'sonner'
import { useT } from '../../i18n/context'
import { checkpointsApi } from '../../lib/api'
import { cn, elapsedClock } from '../../lib/utils'
import type { Checkpoint, Task } from '../../types'

/** The question a waiting task cannot go on without, and the place to answer it. */
export function PendingQuestion({ task }: { task: Task }) {
  const waiting = task.status === 'waiting_human'
  const { data } = useQuery({
    queryKey: ['checkpoints', 'by-task', task.id],
    queryFn: () => checkpointsApi.listByTask(task.id, { newest_first: true, limit: 1 }),
    enabled: waiting,
    refetchInterval: waiting ? 10_000 : false,
  })
  // The agent waits for one answer at a time: the one to its latest question.
  const latest = data?.items[0]
  if (!waiting || !latest) return null
  if (latest.status === 'pending') return <Question key={latest.id} question={latest} />
  return latest.status === 'timeout' ? <TimedOut /> : null
}

function Question({ question }: { question: Checkpoint }) {
  const t = useT()
  const queryClient = useQueryClient()
  const [answer, setAnswer] = useState('')

  const send = useMutation({
    mutationFn: () => checkpointsApi.answer(question.id, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', question.task_id] })
      queryClient.invalidateQueries({ queryKey: ['checkpoints', 'by-task', question.task_id] })
      toast.success(t('task.question.sent'))
    },
    onError: () => toast.error(t('task.question.failed')),
  })
  const sendable = answer.trim() !== '' && !send.isPending

  return (
    <section
      aria-label={t('task.question.title')}
      className="flex flex-shrink-0 items-start gap-3 rounded-[10px] border border-amber-300 bg-amber-50 p-4"
    >
      <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-amber-700" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
          <p className="text-[14px] font-medium text-amber-900">{t('task.question.title')}</p>
          {question.timeout_at && <Countdown until={question.timeout_at} />}
        </div>
        <div className="checkpoint-md mb-3 text-[13px] text-amber-900">
          <ReactMarkdown>{question.question}</ReactMarkdown>
        </div>
        {question.context && (
          <div className="checkpoint-md checkpoint-md--context mb-3 max-h-48 overflow-y-auto rounded border border-amber-200 bg-amber-100/60 px-3 py-2.5 text-[12.5px] text-amber-900">
            <ReactMarkdown>{question.context}</ReactMarkdown>
          </div>
        )}
        <div className="flex gap-2">
          <textarea
            className="textarea flex-1 text-[13px]"
            rows={2}
            aria-label={t('task.question.title')}
            placeholder={t('task.question.placeholder')}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey)) return
              event.preventDefault()
              if (sendable) send.mutate()
            }}
          />
          <button type="button" className="btn btn-primary self-end" onClick={() => send.mutate()} disabled={!sendable}>
            {send.isPending ? t('task.question.sending') : t('task.question.submit')}
          </button>
        </div>
      </div>
    </section>
  )
}

function TimedOut() {
  const t = useT()
  return (
    <section className="flex flex-shrink-0 items-start gap-3 rounded-[10px] border border-border bg-surface-muted p-4">
      <Timer size={18} className="mt-0.5 flex-shrink-0 text-text-secondary" />
      <div>
        <p className="mb-0.5 text-[14px] font-medium text-text-primary">{t('task.question.timedOut.title')}</p>
        <p className="text-[13px] text-text-secondary">{t('task.question.timedOut.body')}</p>
      </div>
    </section>
  )
}

function Countdown({ until }: { until: string }) {
  const t = useT()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const seconds = (Date.parse(until) - now) / 1000
  return (
    <span
      className={cn(
        'flex items-center gap-1 text-[12.5px] font-medium tabular-nums',
        seconds < 60 ? 'text-red-700' : 'text-amber-800'
      )}
    >
      <Timer size={12} />
      {seconds <= 0 ? t('task.question.expired') : t('task.question.left', { time: elapsedClock(seconds) })}
    </span>
  )
}
