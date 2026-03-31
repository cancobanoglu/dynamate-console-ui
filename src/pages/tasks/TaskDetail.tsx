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
  ScrollText,
  FileCheck2,
} from 'lucide-react'
import { tasksApi, checkpointsApi } from '../../lib/api'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { RelativeTime } from '../../components/ui/RelativeTime'
import { LogStream } from '../../components/ui/LogStream'
import { absoluteTime } from '../../lib/utils'
import { cn } from '../../lib/utils'

export function TaskDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [checkpointAnswer, setCheckpointAnswer] = useState('')
  const [rightTab, setRightTab] = useState<'logs' | 'result'>('logs')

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

  const taskResult = task?.result as Record<string, string> | null | undefined
  const hasResultSummary = !!(taskResult?.summary || taskResult?.mr_url)

  useEffect(() => {
    if (task?.status === 'done' && hasResultSummary) {
      setRightTab('result')
    }
  }, [task?.status, hasResultSummary])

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
              <h1 className="text-[20px] font-medium text-text-primary">
                {task.title}
              </h1>
              {(task.retry_count ?? 0) > 0 && (
                <span className="text-[11px] font-medium px-2 py-0.5 bg-blue-50 text-blue-600 border border-blue-200 rounded-full">
                  Retry #{task.retry_count}
                </span>
              )}
            </div>
            <p className="text-[13px] text-text-muted mt-0.5">
              {task.agent?.name && `${task.agent.name}`}
              {task.project?.name && ` · ${task.project.name}`}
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
        <div className="flex-shrink-0 mb-4 border border-[#E8E6E0] bg-[#FAFAF9] rounded-[10px] p-4">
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

      <div className="flex-1 flex gap-4 min-h-0">
        <div className="w-[35%] flex-shrink-0 overflow-y-auto">
          <div className="card h-full">
            <div className="space-y-4">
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
                  <MetaItem
                    icon={User}
                    label="Agent"
                    value={task.agent.name}
                  />
                )}
                {task.project && (
                  <MetaItem
                    icon={FolderGit2}
                    label="Project"
                    value={task.project.name}
                  />
                )}
                {task.branch_from && (
                  <MetaItem
                    icon={GitBranch}
                    label="Branch From"
                    value={
                      <span className="font-mono text-[11px]">
                        {task.branch_from}
                      </span>
                    }
                  />
                )}
                <MetaItem
                  icon={Zap}
                  label="Source"
                  value={
                    <span className="capitalize">{task.source}</span>
                  }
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

              {task.context?.related_files &&
                task.context.related_files.length > 0 && (
                  <div>
                    <p className="form-label mb-1">Related Files</p>
                    <div className="space-y-1">
                      {task.context.related_files.map((f) => (
                        <p
                          key={f}
                          className="text-[12px] font-mono text-text-secondary"
                        >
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
                        <li
                          key={i}
                          className="text-[13px] text-text-secondary leading-relaxed"
                        >
                          {c}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

              {task.error && (
                <div className="border-t border-[#E8E6E0] pt-4">
                  <p className="form-label mb-2 text-red-600">Error</p>
                  <p className="text-[13px] text-red-600 leading-relaxed whitespace-pre-line">
                    {task.error}
                  </p>
                </div>
              )}

              {hasResultSummary && (
                <div className="border-t border-[#E8E6E0] pt-4">
                  <button
                    onClick={() => setRightTab('result')}
                    className="inline-flex items-center gap-1.5 text-[13px] text-blue-600 hover:underline font-medium"
                  >
                    <FileCheck2 size={13} />
                    View Result
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
          {hasResultSummary && (
            <div className="flex items-center gap-1 mb-2 flex-shrink-0">
              <button
                onClick={() => setRightTab('logs')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] transition-colors',
                  rightTab === 'logs'
                    ? 'bg-[#0F0F0E] text-white font-medium'
                    : 'text-text-secondary hover:bg-[#F8F7F4] hover:text-text-primary'
                )}
              >
                <ScrollText size={13} />
                Activity Log
              </button>
              <button
                onClick={() => setRightTab('result')}
                className={cn(
                  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] text-[13px] transition-colors',
                  rightTab === 'result'
                    ? 'bg-[#0F0F0E] text-white font-medium'
                    : 'text-text-secondary hover:bg-[#F8F7F4] hover:text-text-primary'
                )}
              >
                <FileCheck2 size={13} />
                Result
              </button>
            </div>
          )}

          {rightTab === 'logs' ? (
            <div className="flex-1 min-h-0 card p-0 overflow-hidden">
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
          ) : (
            <div className="flex-1 min-h-0 card overflow-y-auto">
              {taskResult?.mr_url && (
                <a
                  href={taskResult.mr_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 mb-4 text-[13px] font-medium text-white bg-[#0F0F0E] rounded-[8px] hover:bg-[#2A2A28] transition-colors"
                >
                  <ExternalLink size={13} />
                  View Merge Request
                </a>
              )}
              {taskResult?.summary && (
                <div className="task-result-md">
                  <ReactMarkdown>{taskResult.summary}</ReactMarkdown>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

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

function CheckpointCountdown({ timeoutAt }: { timeoutAt: string }) {
  const [remaining, setRemaining] = useState('')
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
