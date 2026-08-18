import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { format, subDays } from 'date-fns'
import {
  ArrowRight,
  AlertTriangle,
  MessageCircle,
  Calendar,
  MoreHorizontal,
  Network,
} from 'lucide-react'
import { tasksApi, agentsApi, setupApi, projectsApi } from '../lib/api'
import { StatusBadge } from '../components/ui/StatusBadge'
import { AgentAvatar } from '../components/ui/AgentAvatar'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState } from '../components/ui/EmptyState'
import { DonutChart } from '../components/ui/DonutChart'
import { CircularProgress } from '../components/ui/CircularProgress'
import { StatCard } from '../components/ui/StatCard'

export function Dashboard() {
  const navigate = useNavigate()

  const { data: runningData } = useQuery({
    queryKey: ['tasks', { status: 'running' }],
    queryFn: () => tasksApi.list({ status: 'running' }),
    refetchInterval: 10_000,
  })
  const runningTasks = runningData?.items ?? []

  const { data: waitingData } = useQuery({
    queryKey: ['tasks', { status: 'waiting_human' }],
    queryFn: () => tasksApi.list({ status: 'waiting_human' }),
    refetchInterval: 10_000,
  })
  const waitingTasks = waitingData?.items ?? []

  const { data: doneData } = useQuery({
    queryKey: ['tasks', { status: 'done' }],
    queryFn: () => tasksApi.list({ status: 'done', limit: 200 }),
  })
  const doneTasks = doneData?.items ?? []

  const { data: failedData } = useQuery({
    queryKey: ['tasks', { status: 'failed' }],
    queryFn: () => tasksApi.list({ status: 'failed', limit: 200 }),
  })
  const failedTasks = failedData?.items ?? []

  const { data: recentData } = useQuery({
    queryKey: ['tasks', 'recent'],
    queryFn: () => tasksApi.list({ limit: 10 }),
  })
  const allTasks = recentData?.items ?? []

  const { data: agentsData } = useQuery({
    queryKey: ['agents', { active_only: true }],
    queryFn: () => agentsApi.list({ active_only: true }),
  })
  const agents = agentsData?.items ?? []

  const { data: setupStatus } = useQuery({
    queryKey: ['setup', 'status'],
    queryFn: setupApi.getStatus,
    retry: false,
  })

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
  })
  const firstProject = projectsData?.items?.[0]

  const activeTasks = [...runningTasks, ...waitingTasks]

  const chartData = Array.from({ length: 14 }, (_, i) => {
    const date = subDays(new Date(), 13 - i)
    const dateStr = format(date, 'yyyy-MM-dd')
    const dayDone = doneTasks.filter(
      (t) => t.completed_at && t.completed_at.startsWith(dateStr)
    ).length
    const dayFailed = failedTasks.filter(
      (t) => t.completed_at && t.completed_at.startsWith(dateStr)
    ).length
    return {
      date: format(date, 'MMM d'),
      done: dayDone,
      failed: dayFailed,
    }
  })

  const setupIssues = setupStatus
    ? [
        !setupStatus.database?.configured,
        !setupStatus.redis?.configured,
        !setupStatus.git?.configured,
        !setupStatus.slack?.configured,
        !setupStatus.claude_code?.path,
      ].filter(Boolean).length
    : 0

  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const completedToday = doneTasks.filter(
    (t) => t.completed_at && t.completed_at.startsWith(todayStr)
  ).length

  const totalTasks = (doneData?.total ?? doneTasks.length) + (failedData?.total ?? failedTasks.length) + activeTasks.length
  const donePercent = totalTasks > 0 ? Math.round(((doneData?.total ?? doneTasks.length) / totalTasks) * 100) : 0
  const activePercent = totalTasks > 0 ? Math.round((activeTasks.length / totalTasks) * 100) : 0
  const failedPercent = totalTasks > 0 ? Math.round(((failedData?.total ?? failedTasks.length) / totalTasks) * 100) : 0

    const donutData = [
    { name: `Active: ${activePercent}%`, value: activeTasks.length || 1, color: 'rgb(var(--color-accent-rgb))' },
    { name: `Completed: ${donePercent}%`, value: (doneData?.total ?? doneTasks.length) || 1, color: 'var(--color-status-done)' },
    { name: `Failed: ${failedPercent}%`, value: (failedData?.total ?? failedTasks.length) || 1, color: 'var(--color-status-cancelled)' },
  ]

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 rounded-lg border border-accent/25 bg-accent-light/50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-accent text-white">
            <Network size={16} />
          </span>
          <div>
            <p className="text-[14px] font-semibold text-text-primary">
              System-aware engineering
            </p>
            <p className="mt-0.5 text-[13px] text-text-secondary">
              Open a project to scan the system map, review PR impact, plan change sets, and ask Dynamate before a release.
            </p>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {firstProject ? (
            <Link
              to={`/projects/${firstProject.id}/system`}
              className="btn btn-primary"
            >
              Open System
              <ArrowRight size={14} />
            </Link>
          ) : (
            <Link to="/projects" className="btn btn-primary">
              Create a project
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
      </div>

      {setupIssues > 0 && (
        <div className="mb-5 flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5">
          <AlertTriangle size={16} className="text-amber-600 flex-shrink-0" />
          <p className="text-[13px] text-amber-800">
            <strong>
              {setupIssues} service connectivity issue
              {setupIssues > 1 ? 's' : ''} detected.
            </strong>{' '}
            <Link to="/setup" className="underline">
              View Setup & Diagnostics →
            </Link>
          </p>
        </div>
      )}

      {waitingTasks.length > 0 && (
        <div className="mb-5 border border-amber-300 bg-amber-50 rounded-md overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-3 border-b border-amber-200">
            <span className="relative flex h-2 w-2 flex-shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <p className="text-[13px] font-medium text-amber-900">
              {waitingTasks.length === 1
                ? '1 agent is waiting for your input'
                : `${waitingTasks.length} agents are waiting for your input`}
            </p>
          </div>
          <div className="divide-y divide-amber-100">
            {waitingTasks.map((task) => (
              <Link
                key={task.id}
                to={`/tasks/${task.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-amber-100/60 transition-colors group"
              >
                {task.agent && (
                  <AgentAvatar
                    slug={task.agent.slug}
                    name={task.agent.name}
                    size="sm"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-amber-900 truncate">
                    {task.title}
                  </p>
                  <p className="text-[11px] text-amber-700">
                    {task.agent?.name}
                    {task.project?.name && ` · ${task.project.name}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-700 bg-amber-100 border border-amber-200 rounded-full px-2.5 py-1 group-hover:bg-amber-200 transition-colors">
                  <MessageCircle size={11} />
                  Reply
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Stat Cards */}
      <div className="grid grid-cols-2 gap-3 mb-5 lg:grid-cols-4">
        <StatCard
          label="Active Tasks"
          value={activeTasks.length}
          trend={activeTasks.length > 0 ? 4.2 : 0}
          trendLabel="since last week"
          linkTo="/tasks"
        />
        <StatCard
          label="Completed"
          value={doneData?.total ?? doneTasks.length}
          trend={completedToday > 0 ? 1.8 : -0.6}
          trendLabel="this week"
          linkTo="/tasks"
        />
        <StatCard
          label="Failed"
          value={failedData?.total ?? failedTasks.length}
          trend={failedTasks.length > 0 ? 0.5 : 0}
          trendLabel="since last week"
          linkTo="/tasks"
        />
        <StatCard
          label="Active Agents"
          value={agentsData?.total ?? agents.length}
          trend={2.7}
          trendLabel="from last week"
          linkTo="/agents"
        />
      </div>

      {/* Charts: Bar chart + Donut */}
      <div className="grid grid-cols-1 gap-3 mb-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-4">
              <h2 className="text-[15px] font-semibold">Task Activity Over Time</h2>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-sm bg-accent" />
                  <span className="text-[11px] text-text-secondary">Done</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-sm bg-red-400" />
                  <span className="text-[11px] text-text-secondary">Failed</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12px] text-text-secondary hover:bg-surface-muted transition-colors"
            >
              <Calendar size={12} />
              Last 14 days
            </button>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={chartData} barSize={12} barGap={3}>
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: 'var(--color-text-muted)' }}
                axisLine={false}
                tickLine={false}
                width={30}
              />
              <Tooltip
                contentStyle={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 8,
                  fontSize: 12,
                  padding: '8px 12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                }}
                labelStyle={{ color: 'var(--color-text-primary)' }}
                itemStyle={{ color: 'var(--color-text-secondary)' }}
                cursor={{ fill: 'var(--color-surface-muted)' }}
              />
              <Bar dataKey="done" name="Done" fill="rgb(var(--color-accent-rgb))" radius={[4, 4, 0, 0]} />
              <Bar dataKey="failed" name="Failed" fill="var(--color-status-failed)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[15px] font-semibold">Task Status Distribution</h2>
            <button
              type="button"
              className="text-text-muted hover:text-text-primary transition-colors"
            >
              <MoreHorizontal size={16} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center">
            <DonutChart
              data={donutData}
              centerLabel={String(totalTasks)}
              centerSub="total"
              size={170}
            />
          </div>
        </div>
      </div>

      {/* Recent Tasks Table */}
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[15px] font-semibold">Recent Tasks</h2>
          <Link
            to="/tasks"
            className="text-[13px] text-accent hover:text-accent-dark flex items-center gap-1 font-medium transition-colors"
          >
            View all <ArrowRight size={13} />
          </Link>
        </div>
        {allTasks.length === 0 ? (
          <EmptyState
            icon={MessageCircle}
            title="No tasks yet"
            description="Create your first task to get started"
            action={{
              label: '+ New Task',
              onClick: () => navigate('/tasks'),
            }}
            className="py-8"
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Agent</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {allTasks.slice(0, 10).map((task) => {
                const progress =
                  task.status === 'done'
                    ? 100
                    : task.status === 'failed'
                      ? 0
                      : task.status === 'running'
                        ? 60
                        : 30
                return (
                  <tr key={task.id}>
                    <td>
                      <Link
                        to={`/tasks/${task.id}`}
                        className="text-[13px] font-medium text-text-primary hover:text-accent transition-colors"
                      >
                        {task.title}
                      </Link>
                    </td>
                    <td className="text-text-secondary text-[13px]">
                      {task.agent?.name ?? '—'}
                    </td>
                    <td>
                      <StatusBadge status={task.status} />
                    </td>
                    <td>
                      <CircularProgress value={progress} size={28} strokeWidth={2.5} />
                    </td>
                    <td className="text-text-muted text-[12px]">
                      <RelativeTime timestamp={task.created_at} />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}


