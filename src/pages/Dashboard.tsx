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
  ListTodo,
  CheckCircle2,
  XCircle,
  Bot,
  ArrowRight,
  AlertTriangle,
  MessageCircle,
} from 'lucide-react'
import { tasksApi, agentsApi, setupApi } from '../lib/api'
import { StatusBadge } from '../components/ui/StatusBadge'
import { AgentAvatar } from '../components/ui/AgentAvatar'
import { RelativeTime } from '../components/ui/RelativeTime'
import { EmptyState } from '../components/ui/EmptyState'
import { cn } from '../lib/utils'

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconColor,
}: {
  label: string
  value: string | number
  sub?: string
  icon: React.ElementType
  iconColor: string
}) {
  return (
    <div className="card flex items-start gap-4">
      <div
        className={cn(
          'w-9 h-9 rounded-[8px] flex items-center justify-center flex-shrink-0',
          iconColor
        )}
      >
        <Icon size={17} />
      </div>
      <div>
        <p className="text-label text-text-secondary mb-1">{label}</p>
        <p className="text-[28px] font-medium text-text-primary leading-none">{value}</p>
        {sub && <p className="text-[12px] text-text-muted mt-1">{sub}</p>}
      </div>
    </div>
  )
}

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
        !setupStatus.database?.connected,
        !setupStatus.redis?.connected,
        !setupStatus.gitlab?.configured,
        !setupStatus.slack?.configured,
        !setupStatus.claude_code?.configured,
      ].filter(Boolean).length
    : 0

  const todayStr = format(new Date(), 'yyyy-MM-dd')
  const completedToday = doneTasks.filter(
    (t) => t.completed_at && t.completed_at.startsWith(todayStr)
  ).length

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1>Dashboard</h1>
          <p className="text-[13px] text-text-secondary mt-0.5">
            Platform overview & active tasks
          </p>
        </div>
      </div>

      {setupIssues > 0 && (
        <div className="mb-6 flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-[10px] px-4 py-3">
          <AlertTriangle size={16} className="text-amber-600 flex-shrink-0" />
          <p className="text-[13px] text-amber-800">
            <strong>{setupIssues} service connectivity issue{setupIssues > 1 ? 's' : ''} detected.</strong>{' '}
            <Link to="/setup" className="underline">
              View Setup & Diagnostics →
            </Link>
          </p>
        </div>
      )}

      {waitingTasks.length > 0 && (
        <div className="mb-6 border border-amber-300 bg-amber-50 rounded-[10px] overflow-hidden">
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

      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard
          label="Active Tasks"
          value={activeTasks.length}
          sub={`${runningTasks.length} running`}
          icon={ListTodo}
          iconColor="bg-blue-50 text-blue-600"
        />
        <StatCard
          label="Completed"
          value={doneData?.total ?? doneTasks.length}
          sub={`today: ${completedToday}`}
          icon={CheckCircle2}
          iconColor="bg-green-50 text-green-600"
        />
        <StatCard
          label="Failed"
          value={failedData?.total ?? failedTasks.length}
          sub="total"
          icon={XCircle}
          iconColor="bg-red-50 text-red-600"
        />
        <StatCard
          label="Active Agents"
          value={agentsData?.total ?? agents.length}
          sub="configured"
          icon={Bot}
          iconColor="bg-purple-50 text-purple-600"
        />
      </div>

      <div className="grid grid-cols-[1fr_1.6fr] gap-4 mb-4">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[15px] font-medium">Active Tasks</h2>
            {activeTasks.length > 0 && (
              <span className="text-[11px] font-medium px-2 py-0.5 bg-blue-50 text-blue-700 rounded-full">
                {activeTasks.length}
              </span>
            )}
          </div>
          {activeTasks.length === 0 ? (
            <EmptyState
              icon={ListTodo}
              title="No active tasks"
              description="Tasks you create will appear here when running"
              className="py-8"
            />
          ) : (
            <div className="space-y-3">
              {activeTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-start gap-3 py-2 border-b border-[#E8E6E0] last:border-0"
                >
                  {task.agent && (
                    <AgentAvatar
                      slug={task.agent.slug}
                      name={task.agent.name}
                      size="sm"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <Link
                      to={`/tasks/${task.id}`}
                      className="text-[13px] font-medium text-text-primary hover:underline truncate block"
                    >
                      {task.title}
                    </Link>
                    <p className="text-[11px] text-text-muted">
                      {task.agent?.name} {task.project?.name && `· ${task.project.name}`}
                    </p>
                  </div>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="text-[15px] font-medium mb-4">Task Activity (14 days)</h2>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} barSize={8} barGap={2}>
              <XAxis
                dataKey="date"
                tick={{ fontSize: 11, fill: '#A8A7A1' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis hide />
              <Tooltip
                contentStyle={{
                  background: '#fff',
                  border: '1px solid #E8E6E0',
                  borderRadius: 6,
                  fontSize: 12,
                  padding: '6px 10px',
                }}
                cursor={{ fill: '#F8F7F4' }}
              />
              <Bar dataKey="done" name="Done" fill="#16A34A" radius={[3, 3, 0, 0]} />
              <Bar dataKey="failed" name="Failed" fill="#DC2626" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-green-600 inline-block" />
              <span className="text-[11px] text-text-secondary">Done</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
              <span className="text-[11px] text-text-secondary">Failed</span>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-[15px] font-medium">Recent Tasks</h2>
          <Link
            to="/tasks"
            className="text-[13px] text-text-secondary hover:text-text-primary flex items-center gap-1"
          >
            View all <ArrowRight size={13} />
          </Link>
        </div>
        {allTasks.length === 0 ? (
          <EmptyState
            icon={ListTodo}
            title="No tasks yet"
            description="Create your first task to get started"
            action={{ label: '+ New Task', onClick: () => navigate('/tasks') }}
            className="py-8"
          />
        ) : (
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>Agent</th>
                <th>Status</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {allTasks.slice(0, 10).map((task) => (
                <tr key={task.id}>
                  <td>
                    <Link
                      to={`/tasks/${task.id}`}
                      className="text-[13px] font-medium text-text-primary hover:underline"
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
                  <td className="text-text-muted text-[12px]">
                    <RelativeTime timestamp={task.created_at} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
