import { useState, useEffect } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ArrowLeft,
  ExternalLink,
  AlertTriangle,
  Clock,
  GitBranch,
  User,
  FolderGit2,
  Zap,
  Timer,
  RotateCcw,
  Link2,
  FileCheck2,
  Loader2,
  Monitor,
  Code2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { tasksApi, checkpointsApi } from '../../lib/api'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { RelativeTime } from '../../components/ui/RelativeTime'
import { LogStream } from '../../components/ui/LogStream'
import { absoluteTime } from '../../lib/utils'
import { cn } from '../../lib/utils'
import type { Task, ReviewInlineComment } from '../../types'
import { isReviewResult } from '../../types'
import type { TaskExternalRefSlack, Checkpoint } from '../../types'
import { PrImpactPanel } from '../../components/reviews/PrImpactPanel'

export function TaskDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [checkpointAnswer, setCheckpointAnswer] = useState('')

  const { data: task, isLoading } = useQuery({
    queryKey: ['tasks', id],
    queryFn: () => tasksApi.get(id!),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      return status && ['running', 'pending', 'waiting_human'].includes(status)
        ? 15_000
        : false
    },
  })

  const { data: checkpointsData } = useQuery({
    queryKey: ['checkpoints', 'by-task', id],
    queryFn: () => checkpointsApi.listByTask(id!, { limit: 10 }),
    enabled: !!id && task?.status === 'waiting_human',
    refetchInterval: task?.status === 'waiting_human' ? 10_000 : false,
  })
  const pendingCheckpoint = checkpointsData?.items?.find(
    (cp) => cp.status === 'pending'
  )
  const cancelMutation = useMutation({
    mutationFn: () => tasksApi.cancel(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] })
      toast.success('Task cancelled')
    },
    onError: () => toast.error('Failed to cancel task'),
  })

  const rerunMutation = useMutation({
    mutationFn: () => tasksApi.rerun(id!),
    onSuccess: (newTask) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task rerun started')
      navigate(`/tasks/${newTask.id}`)
    },
    onError: () => toast.error('Failed to rerun task'),
  })

  const checkpointMutation = useMutation({
    mutationFn: (answer: string) =>
      checkpointsApi.answer(pendingCheckpoint!.id, answer),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks', id] })
      queryClient.invalidateQueries({
        queryKey: ['checkpoints', 'by-task', id],
      })
      setCheckpointAnswer('')
      toast.success('Answer submitted')
    },
    onError: () => toast.error('Failed to submit answer'),
  })

  if (isLoading) {
    return (
      <div className="py-20 text-center text-text-muted text-[13px]">
        Loading task...
      </div>
    )
  }

  if (!task) {
    return (
      <div className="py-20 text-center text-text-muted text-[13px]">
        Task not found.{' '}
        <Link to="/tasks" className="underline">
          Back to tasks
        </Link>
      </div>
    )
  }

  const isTerminal = ['done', 'failed', 'cancelled'].includes(task.status)
  const isRerunnable = ['failed', 'cancelled'].includes(task.status)

  return (
    <div className="flex flex-col h-[calc(100vh-56px)]">
      {/* Header */}
      <div className="flex-shrink-0 mb-4">
        <Link
          to="/tasks"
          className="inline-flex items-center gap-1 text-[13px] text-text-secondary hover:text-text-primary mb-3"
        >
          <ArrowLeft size={13} /> Back to Tasks
        </Link>
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[22px] font-bold tracking-[-0.02em] text-text-primary">
                {task.title}
              </h1>
              {(task.retry_count ?? 0) > 0 && (
                <span className="text-[11px] font-medium px-2 py-0.5 bg-accent-light text-accent border border-accent/20 rounded-full">
                  Retry #{task.retry_count}
                </span>
              )}
            </div>
            <p className="text-[13px] text-text-muted mt-0.5">
              {task.agent?.name && `${task.agent.name}`}
              {task.project?.name && ` · ${task.project.name}`}
              {task.repository?.name && ` · ${task.repository.name}`}
              {task.branch_from && task.branch_from !== 'main' && ` · `}
              {task.branch_from && task.branch_from !== 'main' && (
                <span className="font-mono">{task.branch_from}</span>
              )}
              {task.parent_task_id && (
                <>
                  {' · '}
                  <Link
                    to={`/tasks/${task.parent_task_id}`}
                    className="inline-flex items-center gap-0.5 hover:underline"
                  >
                    <Link2 size={11} />
                    original task
                  </Link>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isRerunnable && (
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => rerunMutation.mutate()}
                disabled={rerunMutation.isPending}
              >
                <RotateCcw size={13} />
                {rerunMutation.isPending ? 'Starting...' : 'Rerun Task'}
              </button>
            )}
            {!isTerminal && (
              <button
                className="btn btn-danger btn-sm"
                onClick={() => {
                  if (confirm('Cancel this task?')) cancelMutation.mutate()
                }}
                disabled={cancelMutation.isPending}
              >
                Cancel Task
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Checkpoint prompt */}
      {task.status === 'waiting_human' && pendingCheckpoint && (
        <div className="flex-shrink-0 mb-4 border border-amber-300 bg-amber-50 rounded-[10px] p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[14px] font-medium text-amber-900">
                  Agent is asking you a question
                </p>
                {pendingCheckpoint.timeout_at && (
                  <CheckpointCountdown timeoutAt={pendingCheckpoint.timeout_at} />
                )}
              </div>
              <div className="text-[13px] text-amber-800 mb-3 checkpoint-md">
                <ReactMarkdown>{pendingCheckpoint.question}</ReactMarkdown>
              </div>
              {pendingCheckpoint.context && (
                <div className="text-[12px] text-amber-700 mb-3 bg-amber-100/60 rounded px-3 py-2.5 border border-amber-200 checkpoint-md checkpoint-md--context">
                  <ReactMarkdown>{pendingCheckpoint.context}</ReactMarkdown>
                </div>
              )}
              <div className="flex gap-2">
                <textarea
                  className="textarea flex-1 text-[13px]"
                  rows={2}
                  placeholder="Type your answer… (Cmd+Enter to submit)"
                  value={checkpointAnswer}
                  onChange={(e) => setCheckpointAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                      e.preventDefault()
                      if (checkpointAnswer.trim() && !checkpointMutation.isPending) {
                        checkpointMutation.mutate(checkpointAnswer)
                      }
                    }
                  }}
                />
                <button
                  className="btn btn-primary self-end"
                  onClick={() => checkpointMutation.mutate(checkpointAnswer)}
                  disabled={!checkpointAnswer.trim() || checkpointMutation.isPending}
                >
                  {checkpointMutation.isPending ? 'Sending...' : 'Submit'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {task.status === 'waiting_human' && !pendingCheckpoint && checkpointsData && (
        <div className="flex-shrink-0 mb-4 border border-border bg-surface-muted rounded-[10px] p-4">
          <div className="flex items-start gap-3">
            <Timer size={18} className="text-text-muted flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[14px] font-medium text-text-primary mb-0.5">
                Waiting for agent
              </p>
              <p className="text-[13px] text-text-muted">
                The previous question timed out. The agent will continue or the task may need to be cancelled.
              </p>
            </div>
          </div>
        </div>
      )}

      {/*
        Main content grid:
        – Default (<2xl): 2 columns [35% | 1fr]
        – 2xl+:          3 columns [22rem | 1.15fr | 1fr]
      */}
      <div className={cn(
        'flex-1 min-h-0 grid gap-4',
        'grid-cols-[minmax(0,35%)_minmax(0,1fr)]',
        '2xl:grid-cols-[22rem_minmax(0,1.15fr)_minmax(0,1fr)]',
      )}>
        {/* Column 1 – Task metadata */}
        <div className="overflow-y-auto">
          <MetadataColumn task={task} />
        </div>

        {/*
          At <2xl this div is a flex-col container occupying the second grid cell.
          At 2xl `contents` dissolves this box so LogStream and OutputPanel
          become direct grid children, filling columns 2 and 3 respectively.
        */}
        <div className="min-h-0 flex flex-col gap-3 2xl:contents">
          {/* Output / Result panel – stacks on top at <2xl; sits in right column at 2xl */}
          <OutputPanel
            task={task}
            className="flex-shrink-0 max-h-[40%] 2xl:max-h-none 2xl:col-start-3 2xl:row-start-1"
          />

          {/* Live Logs – stacks below Output at <2xl; sits in middle column at 2xl */}
          <div className="flex-1 min-h-0 card p-0 overflow-hidden 2xl:col-start-2 2xl:row-start-1">
            <LogStream
              taskId={id!}
              onStatusChange={(status) => {
                queryClient.setQueryData(['tasks', id], (old: typeof task) =>
                  old ? { ...old, status } : old
                )
                queryClient.invalidateQueries({
                  queryKey: ['checkpoints', 'by-task', id],
                })
              }}
              onResult={(result) => {
                queryClient.setQueryData(['tasks', id], (old: typeof task) =>
                  old ? { ...old, result } : old
                )
              }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Metadata column
// ---------------------------------------------------------------------------

function MetadataColumn({ task }: { task: Task }) {
  const { data: checkpointsData } = useQuery({
    queryKey: ['checkpoints', 'by-task', task.id, 'all'],
    queryFn: () => checkpointsApi.listByTask(task.id, { limit: 20 }),
    enabled: true,
  })
  const allCheckpoints = checkpointsData?.items ?? []
  const answeredCheckpoints = allCheckpoints.filter((cp) => cp.status === 'answered')

  return (
    <div className="card space-y-4">
      <RichOriginCard task={task} />

      <div>
        <p className="form-label mb-1">Status</p>
        <StatusBadge status={task.status} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {task.started_at && (
          <MetaItem
            icon={Clock}
            label="Started"
            value={<RelativeTime timestamp={task.started_at} />}
          />
        )}
        <MetaItem
          icon={Clock}
          label="Created"
          value={absoluteTime(task.created_at)}
        />
        {task.agent && (
          <MetaItem icon={User} label="Agent" value={task.agent.name} />
        )}
        {task.project && (
          <MetaItem icon={FolderGit2} label="Project" value={task.project.name} />
        )}
        {task.repository && (
          <MetaItem
            icon={GitBranch}
            label="Repository"
            value={
              <a
                href={task.repository.repo_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 hover:underline text-text-secondary"
              >
                <ExternalLink size={10} />
                {task.repository.name}
              </a>
            }
          />
        )}
        {task.branch_from && (
          <MetaItem
            icon={GitBranch}
            label="Branch From"
            value={
              <span className="font-mono text-[11px]">{task.branch_from}</span>
            }
          />
        )}
        <MetaItem
          icon={Zap}
          label="Source"
          value={<span className="capitalize">{task.source}</span>}
        />
      </div>

      {task.description && (
        <div>
          <p className="form-label mb-1">Description</p>
          <p className="text-[13px] text-text-secondary leading-relaxed">
            {task.description}
          </p>
        </div>
      )}

      {task.context?.related_files && task.context.related_files.length > 0 && (
        <div>
          <p className="form-label mb-1">Related Files</p>
          <div className="space-y-1">
            {task.context.related_files.map((f) => (
              <p key={f} className="text-[12px] font-mono text-text-secondary">
                {f}
              </p>
            ))}
          </div>
        </div>
      )}

      {task.context?.acceptance_criteria &&
        task.context.acceptance_criteria.length > 0 && (
          <div>
            <p className="form-label mb-1">Acceptance Criteria</p>
            <ul className="list-disc list-inside space-y-1">
              {task.context.acceptance_criteria.map((c, i) => (
                <li key={i} className="text-[13px] text-text-secondary leading-relaxed">
                  {c}
                </li>
              ))}
            </ul>
          </div>
        )}

      {answeredCheckpoints.length > 0 && (
        <div>
          <p className="form-label mb-2">Checkpoint History</p>
          <div className="space-y-2">
            {answeredCheckpoints.map((cp) => (
              <div
                key={cp.id}
                className="rounded-[8px] border border-border bg-bg px-3 py-2.5 text-[12px] space-y-1.5"
              >
                <p className="text-text-secondary line-clamp-2">{cp.question}</p>
                {cp.answer && (
                  <p className="text-text-primary font-medium line-clamp-2">
                    ↳ {cp.answer}
                  </p>
                )}
                <CheckpointAnswerBadge checkpoint={cp} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Severity badge for review inline comments
// ---------------------------------------------------------------------------

const SEVERITY_STYLES: Record<string, string> = {
  blocking: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-amber-100 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
  positive: 'bg-green-100 text-green-700 border-green-200',
}

function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border',
        SEVERITY_STYLES[severity] ?? SEVERITY_STYLES.high
      )}
    >
      {severity}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Inline comment list for review tasks
// ---------------------------------------------------------------------------

function InlineCommentList({ comments }: { comments: ReviewInlineComment[] }) {
  if (comments.length === 0) return null
  return (
    <div className="space-y-2 mt-3">
      <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wide">
        Inline Comments ({comments.length})
      </p>
      <div className="space-y-2">
        {comments.map((c, i) => (
          <div
            key={i}
            className={cn(
              'rounded-[6px] border px-3 py-2 text-[12px]',
              c.posted ? 'border-border bg-surface' : 'border-red-200 bg-red-50'
            )}
          >
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <SeverityBadge severity={c.severity} />
              <span className="font-mono text-text-secondary">
                {c.path}:{c.line}
              </span>
              {!c.posted && (
                <span className="text-[11px] text-red-600 font-medium">
                  ⚠ Failed to post{c.error ? `: ${c.error}` : ''}
                </span>
              )}
            </div>
            <p className="text-text-secondary leading-relaxed line-clamp-3">{c.body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Output / Result panel (state-driven)
// ---------------------------------------------------------------------------

function OutputPanel({ task, className }: { task: Task; className?: string }) {
  const isDone = task.status === 'done'
  const isFailed = task.status === 'failed' || task.status === 'cancelled'
  const isActive = ['running', 'pending', 'waiting_human'].includes(task.status)

  let header: React.ReactNode
  let body: React.ReactNode

  if (isDone && task.result) {
    const result = task.result

    if (task.kind === 'review' && isReviewResult(result)) {
      // ── Review result ──────────────────────────────────────────────────
      header = (
        <div className="flex items-center gap-2 flex-wrap">
          <FileCheck2 size={14} className="text-accent" />
          <span className="text-[13px] font-medium text-text-primary">Review</span>
          <a
            href={result.mr_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:text-accent-dark"
          >
            <ExternalLink size={11} />
            Merge Request
          </a>
          <span className="text-[11px] text-green-600 font-medium">
            {result.inline_posted} posted
          </span>
          {result.inline_failed > 0 && (
            <span className="text-[11px] text-red-600 font-medium">
              {result.inline_failed} failed
            </span>
          )}
        </div>
      )
      body = (
        <>
          <div className="task-result-md">
            <ReactMarkdown>{result.summary}</ReactMarkdown>
          </div>
          <InlineCommentList comments={result.inline_comments} />
          {'impact' in result && (
            <div className="mt-4">
              <PrImpactPanel
                impact={(result as Record<string, unknown>).impact as Record<string, unknown>}
                policy={(result as Record<string, unknown>).policy as Record<string, unknown>}
                aiAssessment={(result as Record<string, unknown>).ai_assessment as Record<string, unknown> | undefined}
              />
            </div>
          )}
        </>
      )
    } else if (task.kind === 'investigation') {
      // ── Investigation result ───────────────────────────────────────────
      const generic = result as Record<string, string>
      const content = generic.summary ?? generic.output ?? ''
      header = (
        <div className="flex items-center gap-2">
          <FileCheck2 size={14} className="text-accent" />
          <span className="text-[13px] font-medium text-text-primary">Findings</span>
        </div>
      )
      body = content ? (
        <div className="task-result-md">
          <ReactMarkdown>{content}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-[13px] text-text-muted">No findings returned.</p>
      )
    } else {
      // ── Coding result (default) ────────────────────────────────────────
      const generic = result as Record<string, string>
      const hasSummaryOrMR = !!(generic.summary || generic.mr_url)
      header = (
        <div className="flex items-center gap-2">
          <FileCheck2 size={14} className="text-accent" />
          <span className="text-[13px] font-medium text-text-primary">Result</span>
          {generic.mr_url && (
            <a
              href={generic.mr_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:text-accent-dark ml-1"
            >
              <ExternalLink size={11} />
              Merge Request
            </a>
          )}
        </div>
      )
      body = hasSummaryOrMR ? (
        <div className="task-result-md">
          <ReactMarkdown>{generic.summary ?? ''}</ReactMarkdown>
        </div>
      ) : (
        <p className="text-[13px] text-text-muted">
          Task completed. No structured result was returned.
        </p>
      )
    }
  } else if (isDone) {
    header = (
      <div className="flex items-center gap-2">
        <FileCheck2 size={14} className="text-text-muted" />
        <span className="text-[13px] font-medium text-text-primary">Result</span>
      </div>
    )
    body = (
      <p className="text-[13px] text-text-muted">
        Task completed. No structured result was returned.
      </p>
    )
  } else if (isFailed) {
    header = (
      <div className="flex items-center gap-2">
        <AlertTriangle size={14} className="text-red-500" />
        <span className="text-[13px] font-medium text-text-primary">Output</span>
        <span className="text-[11px] capitalize text-red-500 font-medium">
          {task.status}
        </span>
      </div>
    )
    body = task.error ? (
      <p className="text-[13px] text-red-500 leading-relaxed whitespace-pre-line">
        {task.error}
      </p>
    ) : (
      <p className="text-[13px] text-text-muted">
        Task {task.status}. No error details available.
      </p>
    )
  } else {
    // running / pending / waiting_human
    header = (
      <div className="flex items-center gap-2">
        {isActive && (
          <Loader2 size={13} className="text-accent animate-spin" />
        )}
        <span className="text-[13px] font-medium text-text-primary">Output</span>
      </div>
    )
    body = (
      <div className="space-y-3">
        <p className="text-[13px] text-text-muted leading-relaxed">
          Live output will appear here once the task completes.
        </p>
        {task.started_at && (
          <p className="text-[12px] text-text-muted flex items-center gap-1.5">
            <Clock size={11} className="flex-shrink-0" />
            Started <RelativeTime timestamp={task.started_at} />
          </p>
        )}
      </div>
    )
  }

  return (
    <div className={cn('card p-0 overflow-hidden flex flex-col min-h-0', className)}>
      <div className="flex-shrink-0 px-5 py-3 border-b border-border">
        {header}
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4">
        {body}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function MetaItem({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType
  label: string
  value: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-center gap-1 mb-0.5">
        <Icon size={11} className="text-text-muted" />
        <p className="form-label">{label}</p>
      </div>
      <p className="text-[13px] text-text-secondary">{value}</p>
    </div>
  )
}

function CheckpointCountdown({ timeoutAt }: { timeoutAt: string }) {  const [remaining, setRemaining] = useState('')
  const [isUrgent, setIsUrgent] = useState(false)

  useEffect(() => {
    const update = () => {
      const diff = new Date(timeoutAt).getTime() - Date.now()
      if (diff <= 0) {
        setRemaining('Expired')
        setIsUrgent(true)
        return
      }
      const mins = Math.floor(diff / 60000)
      const secs = Math.floor((diff % 60000) / 1000)
      setIsUrgent(diff < 60_000)
      setRemaining(mins > 0 ? `${mins}m ${secs}s left` : `${secs}s left`)
    }
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [timeoutAt])

  if (!remaining) return null

  return (
    <span
      className={cn(
        'flex items-center gap-1 text-[11px] font-mono font-medium',
        isUrgent ? 'text-red-600' : 'text-amber-600'
      )}
    >
      <Timer size={11} />
      {remaining}
    </span>
  )
}

// ---------------------------------------------------------------------------
// RichOriginCard — shown when task.source === 'slack'
// ---------------------------------------------------------------------------

function RichOriginCard({ task }: { task: Task }) {
  const slack = task.external_ref?.slack as TaskExternalRefSlack | undefined
  const [expanded, setExpanded] = useState(false)

  if (task.source !== 'slack' || !slack) return null

  const decision = slack.intake_decision

  function DecisionBadge() {
    if (!decision) return null
    switch (decision.method) {
      case 'automation_rule':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-800 border border-green-200">
            🎯 Rule: {decision.rule_name ?? decision.rule_id ?? 'matched'}
          </span>
        )
      case 'llm_classifier': {
        const pct = decision.confidence != null ? Math.round(decision.confidence * 100) : null
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-accent-light text-accent border border-accent/20">
            🤖 LLM{pct != null ? ` (${pct}%)` : ''}
          </span>
        )
      }
      case 'clarification':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
            💬 User Selection
          </span>
        )
      case 'legacy_slug_parser':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
            📎 Slug Match
          </span>
        )
      default:
        return null
    }
  }

  return (
    <div className="rounded-[10px] border border-l-4 border-[#4A154B]/20 border-l-[#4A154B] bg-[#4A154B]/5 p-3 space-y-2.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[14px]">💬</span>
        <span className="text-[13px] font-semibold text-[#4A154B]">Created from Slack</span>
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
        {(slack.channel_name || slack.channel_id) && (
          <>
            <span className="text-text-muted">Channel</span>
            <span className="flex items-center gap-1 font-medium text-text-primary">
              {slack.channel_name ?? slack.channel_id}
              {slack.permalink && (
                <a
                  href={slack.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent hover:opacity-80"
                  title="Open in Slack"
                >
                  <ExternalLink size={10} />
                </a>
              )}
            </span>
          </>
        )}
        {slack.user_name && (
          <>
            <span className="text-text-muted">User</span>
            <span className="font-medium text-text-primary">@{slack.user_name}</span>
          </>
        )}
      </div>

      {decision && (
        <div className="space-y-1">
          <p className="text-[11px] text-text-muted uppercase tracking-wide font-semibold">Intake Decision</p>
          <DecisionBadge />
          {decision.reasoning && (
            <p className="text-[11px] text-text-muted italic mt-0.5">{decision.reasoning}</p>
          )}
        </div>
      )}

      {slack.raw_text && (
        <div>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-1 text-[11px] text-text-muted hover:text-text-secondary transition-colors"
          >
            Original Message
            {expanded ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
          </button>
          {expanded && (
            <pre className="mt-1.5 text-[11px] bg-bg border border-border p-2 rounded-[6px] whitespace-pre-wrap break-words max-h-32 overflow-y-auto text-text-secondary">
              {slack.raw_text}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// CheckpointAnswerBadge — answered_via indicator
// ---------------------------------------------------------------------------

function CheckpointAnswerBadge({ checkpoint }: { checkpoint: Checkpoint }) {
  if (checkpoint.status !== 'answered' || !checkpoint.answered_via) return null

  const configs: Record<string, { icon: React.ReactNode; label: string; className: string }> = {
    slack: {
      icon: <span className="text-[10px]">💬</span>,
      label: 'Answered via Slack',
      className: 'bg-[#4A154B]/10 text-[#4A154B] border-[#4A154B]/20',
    },
    ui: {
      icon: <Monitor size={10} />,
      label: 'Answered in UI',
      className: 'bg-accent-light text-accent border-accent/20',
    },
    api: {
      icon: <Code2 size={10} />,
      label: 'Answered via API',
      className: 'bg-gray-100 text-gray-600 border-gray-200',
    },
  }

  const config = configs[checkpoint.answered_via] ?? configs.api

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full border',
        config.className
      )}
    >
      {config.icon}
      {config.label}
      {checkpoint.answered_by && (
        <span className="opacity-70">· {checkpoint.answered_by}</span>
      )}
    </span>
  )
}
