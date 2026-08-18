import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Search, Plus, MoreHorizontal, RotateCcw } from 'lucide-react'
import { tasksApi } from '../../lib/api'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { RelativeTime } from '../../components/ui/RelativeTime'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { NewTaskModal } from './NewTaskModal'
import type { Task, TaskStatus, TaskExternalRefSlack } from '../../types'
import { cn } from '../../lib/utils'

const STATUS_TABS: { key: 'all' | TaskStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'running', label: 'Running' },
  { key: 'done', label: 'Done' },
  { key: 'failed', label: 'Failed' },
  { key: 'waiting_human', label: 'Waiting' },
  { key: 'cancelled', label: 'Cancelled' },
]

const SOURCE_COLORS: Record<string, string> = {
  api: 'bg-purple-50 text-purple-700',
  slack: 'bg-green-50 text-green-700',
  rule: 'bg-amber-50 text-amber-700',
  console: 'bg-accent-light text-accent',
}

export function TasksList() {
  const [activeStatus, setActiveStatus] = useState<'all' | TaskStatus>('all')
  const [search, setSearch] = useState('')
  const [newTaskOpen, setNewTaskOpen] = useState(false)

  const { data: tasksData, isLoading } = useQuery({
    queryKey: ['tasks', { status: activeStatus }],
    queryFn: () =>
      tasksApi.list(
        activeStatus !== 'all' ? { status: activeStatus, limit: 200 } : { limit: 200 }
      ),
    refetchInterval: activeStatus === 'running' ? 10_000 : false,
  })
  const tasks = tasksData?.items ?? []

  const { data: allTasksData } = useQuery({
    queryKey: ['tasks'],
    queryFn: () => tasksApi.list({ limit: 200 }),
  })
  const allTasks = allTasksData?.items ?? []

  const countByStatus = (status: TaskStatus) =>
    allTasks.filter((t) => t.status === status).length

  const filtered = tasks.filter((t) =>
    search
      ? t.title.toLowerCase().includes(search.toLowerCase()) ||
        t.agent?.name?.toLowerCase().includes(search.toLowerCase())
      : true
  )

  return (
    <div>
      <PageHeader
        title="Tasks"
        actions={
          <button
            className="btn btn-primary"
            onClick={() => setNewTaskOpen(true)}
          >
            <Plus size={15} />
            New Task
          </button>
        }
      />

      <div className="flex items-center gap-1 mb-3 border-b border-border">
        {STATUS_TABS.map(({ key, label }) => {
          const count =
            key === 'all' ? allTasks.length : countByStatus(key as TaskStatus)
          return (
            <button
              key={key}
              onClick={() => setActiveStatus(key)}
              className={cn(
                'flex items-center gap-1.5 px-3 py-2 text-[13px] border-b-2 -mb-px transition-colors',
                activeStatus === key
                  ? 'border-accent text-text-primary font-semibold'
                  : 'border-transparent text-text-secondary hover:text-text-primary'
              )}
            >
              {label}
              <span
                className={cn(
                  'text-[11px] px-1.5 py-0.5 rounded-full',
                  activeStatus === key
                    ? 'border border-accent/20 bg-accent-light font-semibold text-accent'
                    : 'bg-bg text-text-muted'
                )}
              >
                {count}
              </span>
            </button>
          )
        })}
      </div>

      <div className="relative mb-3 max-w-xs">
        <Search
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted"
        />
        <input
          className="input pl-9"
          placeholder="Search tasks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="card p-0">
        {isLoading ? (
          <div className="py-16 text-center text-text-muted text-[13px]">
            Loading tasks...
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={search ? 'No tasks match your search' : 'No tasks yet'}
            description={
              search
                ? 'Try a different search term'
                : 'Create your first task to get started'
            }
            action={
              !search
                ? { label: '+ New Task', onClick: () => setNewTaskOpen(true) }
                : undefined
            }
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Source</th>
                <th>Agent</th>
                <th>Project</th>
                <th>Status</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {filtered.map((task) => (
                <tr
                  key={task.id}
                  className={cn(
                    'hover:bg-surface-muted transition-colors',
                    task.status === 'running' && 'task-running-row'
                  )}
                >
                  <td>
                    <Link
                      to={`/tasks/${task.id}`}
                      className="text-[13px] font-medium text-text-primary hover:underline"
                    >
                      {task.title}
                    </Link>
                    {task.branch_from && task.branch_from !== 'main' && (
                      <p className="text-[11px] font-mono text-text-muted truncate max-w-[220px]">
                        {task.branch_from}
                      </p>
                    )}
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span
                        className={cn(
                          'text-[11px] font-medium px-2 py-0.5 rounded-full',
                          SOURCE_COLORS[task.source] ?? 'bg-gray-100 text-gray-600'
                        )}
                      >
                        {task.source}
                      </span>
                      <TaskSlackBadge task={task} />
                    </div>
                  </td>
                  <td className="text-[13px] text-text-secondary">
                    {task.agent?.name ?? '—'}
                  </td>
                  <td className="text-[13px] text-text-secondary">
                    {task.project?.name
                      ? task.repository
                        ? `${task.project.name} · ${task.repository.name}`
                        : task.project.name
                      : '—'}
                  </td>
                  <td>
                    <StatusBadge status={task.status} />
                  </td>
                  <td className="text-[12px] text-text-muted">
                    <RelativeTime timestamp={task.created_at} />
                  </td>
                  <td>
                    <TaskActions taskId={task.id} status={task.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <NewTaskModal open={newTaskOpen} onClose={() => setNewTaskOpen(false)} />
    </div>
  )
}

function TaskActions({
  taskId,
  status,
}: {
  taskId: string
  status: TaskStatus
}) {  const [open, setOpen] = useState(false)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const terminal = ['done', 'failed', 'cancelled'].includes(status)
  const rerunnable = ['failed', 'cancelled'].includes(status)

  const cancelMutation = useMutation({
    mutationFn: () => tasksApi.cancel(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task cancelled')
    },
    onError: () => toast.error('Failed to cancel task'),
  })

  const rerunMutation = useMutation({
    mutationFn: () => tasksApi.rerun(taskId),
    onSuccess: (newTask) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task rerun started')
      navigate(`/tasks/${newTask.id}`)
    },
    onError: () => toast.error('Failed to rerun task'),
  })

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="p-1.5 rounded hover:bg-bg text-text-muted"
      >
        <MoreHorizontal size={15} />
      </button>
      {open && (
        <>
          <div
            className="fixed inset-0 z-10"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-8 z-20 w-36 bg-surface border border-border rounded-[8px] shadow-sm overflow-hidden">
            <Link
              to={`/tasks/${taskId}`}
              className="block px-3 py-2 text-[13px] hover:bg-bg text-text-primary"
              onClick={() => setOpen(false)}
            >
              View
            </Link>
            {rerunnable && (
              <button
                className="flex items-center gap-2 w-full text-left px-3 py-2 text-[13px] hover:bg-bg text-text-primary"
                disabled={rerunMutation.isPending}
                onClick={() => {
                  rerunMutation.mutate()
                  setOpen(false)
                }}
              >
                <RotateCcw size={13} className="text-text-muted" />
                {rerunMutation.isPending ? 'Starting…' : 'Rerun'}
              </button>
            )}
            {!terminal && (
              <button
                className="block w-full text-left px-3 py-2 text-[13px] hover:bg-bg text-red-600"
                onClick={() => {
                  if (confirm('Cancel this task?')) {
                    cancelMutation.mutate()
                  }
                  setOpen(false)
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function TaskSlackBadge({ task }: { task: Task }) {
  if (task.source !== 'slack') return null
  const slack = task.external_ref?.slack as TaskExternalRefSlack | undefined
  const channelName = slack?.channel_name
  const label = channelName ?? 'Slack'

  return (
    <span
      className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border border-[#4A154B]/20 bg-[#4A154B]/10 text-[#4A154B] font-medium"
      title={channelName ? `From Slack · ${channelName}` : 'Created via Slack'}
    >
      <span className="text-[10px]">💬</span>
      {label}
    </span>
  )
}
