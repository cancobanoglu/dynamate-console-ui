import { useState } from 'react'
import { useParams, Link, useSearchParams } from 'react-router-dom'
import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Plus,
  Trash2,
  UserPlus,
  GitBranch,
  ExternalLink,
  Pencil,
  AlertCircle,
  Calendar,
  Info,
} from 'lucide-react'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { format, subDays } from 'date-fns'
import { projectsApi, agentsApi, connectionsApi, repositoriesApi, tasksApi, slackChannelsApi } from '../../lib/api'
import { AgentAvatar } from '../../components/ui/AgentAvatar'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Drawer } from '../../components/ui/Drawer'
import { TabSection } from '../../components/ui/TabSection'
import { DonutChart } from '../../components/ui/DonutChart'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { RelativeTime } from '../../components/ui/RelativeTime'
import { cn } from '../../lib/utils'
import { slugify } from '../../lib/utils'
import { NewTaskModal } from '../tasks/NewTaskModal'
import type {
  Project,
  ProjectUpdateRequest,
  ProjectAgentBrief,
  ProjectConnectionResponse,
  ConnectionPurpose,
  ConnectionProvider,
  Repository,
  RepositoryCreateRequest,
  RepositoryUpdateRequest,
  ProjectSlackChannel,
  ProjectSlackChannelCreateRequest,
  SlackChannelOption,
} from '../../types'

const SLUG_REGEX = /^[a-z0-9-]+$/

const PURPOSE_PROVIDERS: Record<ConnectionPurpose, ConnectionProvider[]> = {
  git: ['gitlab', 'github', 'bitbucket'],
  notification: ['slack', 'discord'],
  issue_tracker: ['jira', 'linear'],
}

type Tab = 'overview' | 'repositories' | 'agents' | 'connections' | 'slack_channels' | 'tasks' | 'settings'

const VALID_TABS: Tab[] = ['overview', 'repositories', 'agents', 'connections', 'slack_channels', 'tasks', 'settings']

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab') as Tab | null
  const [activeTab, setActiveTab] = useState<Tab>(
    tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'overview'
  )
  const [newTaskOpen, setNewTaskOpen] = useState(false)
  const queryClient = useQueryClient()

  function handleTabChange(tab: Tab) {
    setActiveTab(tab)
    setSearchParams({ tab }, { replace: true })
  }

  const { data: project, isLoading } = useQuery({
    queryKey: ['projects', id],
    queryFn: () => projectsApi.get(id!),
    enabled: !!id,
  })

  const { register, handleSubmit } = useForm({
    values: project
      ? {
          name: project.name,
          slug: project.slug,
          description: project.description ?? '',
          conventions_md: project.conventions_md ?? '',
          is_active: project.is_active,
        }
      : undefined,
  })

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      const payload: ProjectUpdateRequest = {
        name: data.name as string,
        description: (data.description as string) || undefined,
        conventions_md: (data.conventions_md as string) || undefined,
        is_active: data.is_active as boolean,
      }
      return projectsApi.update(id!, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project saved')
    },
    onError: () => toast.error('Failed to save'),
  })

  if (isLoading) {
    return (
      <div className="py-20 text-center text-text-muted text-[13px]">
        Loading...
      </div>
    )
  }

  if (!project) return null

  const TABS: { key: Tab; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'repositories', label: 'Repositories' },
    { key: 'agents', label: 'Agents' },
    { key: 'connections', label: 'Connections' },
    { key: 'slack_channels', label: 'Slack Channels' },
    { key: 'tasks', label: 'Task History' },
    { key: 'settings', label: 'Settings' },
  ]

  return (
    <div>
      <Link
        to="/projects"
        className="inline-flex items-center gap-1 text-[13px] text-text-secondary hover:text-text-primary mb-4"
      >
        <ArrowLeft size={13} /> Back to Projects
      </Link>

      <div className="flex items-start justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1>{project.name}</h1>
            <span
              className={cn(
                'text-[12px] px-2 py-0.5 rounded-full',
                project.is_active
                  ? 'bg-green-50 text-green-700'
                  : 'bg-gray-100 text-gray-500'
              )}
            >
              {project.is_active ? 'Active' : 'Inactive'}
            </span>
          </div>
          <p className="text-[13px] text-text-muted font-mono">{project.slug}</p>
          {project.description && (
            <p className="text-[13px] text-text-secondary mt-1">{project.description}</p>
          )}
        </div>
        <button
          className="btn btn-primary"
          onClick={() => setNewTaskOpen(true)}
        >
          <Plus size={15} />
          New Task
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-border mb-6">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => handleTabChange(key)}
            className={cn(
              'px-4 py-2.5 text-[13px] border-b-2 -mb-px transition-colors',
              activeTab === key
                ? 'border-accent text-text-primary font-medium'
                : 'border-transparent text-text-secondary hover:text-text-primary'
            )}
          >
            {label}
            {key === 'repositories' && (
              <span className="ml-1.5 rounded-full bg-bg border border-border px-1.5 py-0.5 text-[10px] text-text-muted">
                {project.repositories?.length ?? 0}
              </span>
            )}
            {key === 'agents' && (
              <span className="ml-1.5 rounded-full bg-bg border border-border px-1.5 py-0.5 text-[10px] text-text-muted">
                {project.agents?.length ?? 0}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <ProjectOverviewTab project={project} />
      )}

      {activeTab === 'repositories' && (
        <ProjectRepositoriesTab projectId={id!} />
      )}

      {activeTab === 'agents' && (
        <ProjectAgentsTab
          projectId={id!}
          assigned={project.agents ?? []}
        />
      )}

      {activeTab === 'connections' && (
        <ProjectConnectionsTab projectId={id!} />
      )}

      {activeTab === 'slack_channels' && (
        <ProjectSlackChannelsTab projectId={id!} />
      )}

      {activeTab === 'tasks' && (
        <ProjectTasksTab projectId={id!} onCreateTask={() => setNewTaskOpen(true)} />
      )}

      {activeTab === 'settings' && (
        <TabSection
          title="General Settings"
          description="Update project name, description, and coding conventions"
        >
          <form
            onSubmit={handleSubmit((d) => updateMutation.mutate(d as Record<string, unknown>))}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Name *</label>
                  <input className="input" {...register('name')} />
                </div>
                <div className="form-group">
                  <label className="form-label">Slug</label>
                  <input
                    className="input font-mono text-[13px] bg-bg text-text-muted"
                    readOnly
                    {...register('slug')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="input resize-none"
                  rows={2}
                  placeholder="Brief description of this project's scope"
                  {...register('description')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Conventions (Markdown)</label>
                <p className="text-[11px] text-text-muted mb-1">
                  Project-wide coding conventions injected into each task context
                </p>
                <textarea
                  className="textarea textarea-mono"
                  rows={10}
                  placeholder="# Coding Conventions&#10;&#10;- Use type hints&#10;- Follow PEP 8..."
                  {...register('conventions_md')}
                />
              </div>

              <div className="form-group">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-accent"
                    {...register('is_active')}
                  />
                  <span className="text-[13px] text-text-primary">Active</span>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={updateMutation.isPending}
                >
                  {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </div>
          </form>
        </TabSection>
      )}

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        initialProjectSlug={project.slug}
      />
    </div>
  )
}

// ─── InfoTooltip ──────────────────────────────────────────────────────────────

function InfoTooltip({ text }: { text: string }) {
  return (
    <div className="relative group inline-flex items-center">
      <Info size={13} className="text-text-muted cursor-help" />
      <div className="pointer-events-none absolute bottom-full right-0 mb-2 w-60 rounded-md border border-border bg-surface px-3 py-2 text-[12px] leading-relaxed text-text-secondary shadow-lg opacity-0 group-hover:opacity-100 transition-opacity z-20">
        {text}
        <span className="absolute -bottom-[5px] right-2.5 block h-2.5 w-2.5 rotate-45 border-b border-r border-border bg-surface" />
      </div>
    </div>
  )
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function ProjectOverviewTab({ project }: { project: Project }) {
  const { data: metrics, isError: metricsError } = useQuery({
    queryKey: ['projects', project.id, 'metrics'],
    queryFn: () => projectsApi.getMetrics(project.id, { days: 14 }),
    staleTime: 60_000,
    retry: 1,
  })

  const { data: recentTasksData } = useQuery({
    queryKey: ['projects', project.id, 'tasks', { limit: 5 }],
    queryFn: () => tasksApi.listByProject(project.id, { limit: 5 }),
  })
  const recentTasks = recentTasksData?.items ?? []

  const totalTasks = metrics?.total_tasks ?? 0
  const completedTasks = metrics?.completed_tasks ?? 0
  const failedTasks = metrics?.failed_tasks ?? 0
  const activeTasks = metrics?.active_tasks ?? 0

  const chartData = metrics?.daily_activity
    ? metrics.daily_activity
    : Array.from({ length: 14 }, (_, i) => {
        const date = subDays(new Date(), 13 - i)
        return { date: format(date, 'yyyy-MM-dd'), done: 0, failed: 0 }
      })

  const donutTotal = completedTasks + failedTasks + activeTasks
  const donePercent = donutTotal > 0 ? Math.round((completedTasks / donutTotal) * 100) : 0
  const failedPercent = donutTotal > 0 ? Math.round((failedTasks / donutTotal) * 100) : 0
  const activePercent = donutTotal > 0 ? Math.round((activeTasks / donutTotal) * 100) : 0

  const donutData = [
    { name: `Active: ${activePercent}%`, value: activeTasks || 1, color: 'rgb(var(--color-accent-rgb))' },
    { name: `Completed: ${donePercent}%`, value: completedTasks || 1, color: 'var(--color-status-done)' },
    { name: `Failed: ${failedPercent}%`, value: failedTasks || 1, color: 'var(--color-status-cancelled)' },
  ]

  function formatDuration(seconds: number | null | undefined) {
    if (seconds == null) return '—'
    if (seconds < 60) return `${seconds}s`
    const mins = Math.round(seconds / 60)
    if (mins < 60) return `${mins}m`
    return `${Math.floor(mins / 60)}h ${mins % 60}m`
  }

  return (
    <div className="space-y-5">
      {metricsError && (
        <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-2.5 text-[13px] text-amber-800">
          <AlertCircle size={14} className="flex-shrink-0" />
          Couldn't load project metrics. Showing placeholder values — try refreshing.
        </div>
      )}

      {/* KPI strip — 3 rich cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

        {/* Card 1: Task Completion */}
        <div className="card flex flex-col gap-3">
          <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
            Task Completion
          </p>
          {metricsError || !metrics ? (
            <p className="text-[32px] font-bold tracking-[-0.02em] text-text-muted leading-none">—</p>
          ) : (
            <>
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="text-[32px] font-bold tracking-[-0.02em] text-text-primary">{completedTasks}</span>
                <span className="text-[18px] font-medium text-text-muted">/ {totalTasks}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-surface-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0}%` }}
                />
              </div>
              <div className="flex items-center gap-4 text-[12px]">
                <span className="flex items-center gap-1.5 text-text-secondary">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent flex-shrink-0" />
                  {activeTasks} active
                </span>
                <span className="flex items-center gap-1.5 text-text-secondary">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-400 flex-shrink-0" />
                  {failedTasks} failed
                </span>
              </div>
            </>
          )}
        </div>

        {/* Card 2: Time Saved + Avg Duration */}
        <div className="card flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
              Time Saved
            </p>
            <InfoTooltip text="Estimated based on a 2-hour manual baseline per completed task. Avg duration is the mean wall-clock time from task start to completion." />
          </div>
          {metricsError || !metrics ? (
            <p className="text-[32px] font-bold tracking-[-0.02em] text-text-muted leading-none">—</p>
          ) : (
            <>
              <p className="text-[32px] font-bold tracking-[-0.02em] text-text-primary leading-none">
                {metrics.estimated_time_saved_hours != null
                  ? `${metrics.estimated_time_saved_hours.toFixed(1)}h`
                  : '—'}
              </p>
              <div className="border-t border-border pt-3 flex items-center justify-between">
                <span className="text-[12px] text-text-muted">Avg task duration</span>
                <span className="text-[13px] font-semibold text-text-primary">
                  {formatDuration(metrics.avg_duration_seconds)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Card 3: Estimated Cost Saved + Token Cost */}
        <div className="card flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] font-semibold uppercase tracking-[0.04em] text-text-secondary">
              Estimated Savings
            </p>
            <InfoTooltip text="Developer cost saved = time saved × $50/h (workspace default rate). Token cost reflects actual LLM API usage and will be available soon." />
          </div>
          {metricsError || !metrics ? (
            <p className="text-[32px] font-bold tracking-[-0.02em] text-text-muted leading-none">—</p>
          ) : (
            <>
              <p className="text-[32px] font-bold tracking-[-0.02em] text-text-primary leading-none">
                {metrics.estimated_cost_saved_usd != null
                  ? `$${metrics.estimated_cost_saved_usd.toFixed(0)}`
                  : '—'}
              </p>
              <div className="border-t border-border pt-3 flex items-center justify-between">
                <span className="text-[12px] text-text-muted">Token cost</span>
                {metrics.token_cost_usd != null ? (
                  <span className="text-[13px] font-semibold text-text-primary">
                    ${metrics.token_cost_usd.toFixed(2)}
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-text-muted">
                    Coming soon
                  </span>
                )}
              </div>
            </>
          )}
        </div>

      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.6fr_1fr]">
        <div className="card">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-4">
              <h2 className="text-[15px] font-semibold">Task Activity</h2>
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
            <div className="flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12px] text-text-secondary">
              <Calendar size={12} />
              Last 14 days
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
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
                width={28}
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
          <h2 className="text-[15px] font-semibold mb-2">Status Distribution</h2>
          <div className="flex-1 flex items-center justify-center">
            <DonutChart
              data={donutData}
              centerLabel={String(donutTotal)}
              centerSub="total"
              size={160}
            />
          </div>
        </div>
      </div>

      {/* Connected agents */}
      {project.agents && project.agents.length > 0 && (
        <TabSection title="Connected Agents" description="Agents assigned to this project">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {project.agents.map((agent) => (
              <div
                key={agent.id}
                className="flex items-center gap-3 rounded-lg border border-border bg-bg/50 px-4 py-3"
              >
                <AgentAvatar slug={agent.slug} name={agent.name} size="sm" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-text-primary truncate">{agent.name}</p>
                  <p className="text-[11px] font-mono text-text-muted truncate">
                    {agent.slug}
                    {agent.role && <span className="ml-1.5 text-text-secondary not-mono">· {agent.role}</span>}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </TabSection>
      )}

      {/* Recent tasks */}
      <TabSection
        title="Recent Tasks"
        description="Latest tasks run for this project"
        actions={
          <Link to="/tasks" className="text-[13px] text-accent hover:text-accent/80 font-medium">
            View all →
          </Link>
        }
        flush
      >
        {recentTasks.length === 0 ? (
          <div className="px-5 py-8 text-center text-[13px] text-text-muted">
            No tasks have been run for this project yet.
          </div>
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
              {recentTasks.map((task) => (
                <tr key={task.id}>
                  <td>
                    <Link
                      to={`/tasks/${task.id}`}
                      className="text-[13px] font-medium text-text-primary hover:text-accent transition-colors"
                    >
                      {task.title}
                    </Link>
                  </td>
                  <td className="text-text-secondary text-[13px]">{task.agent?.name ?? '—'}</td>
                  <td><StatusBadge status={task.status} /></td>
                  <td className="text-text-muted text-[12px]">
                    <RelativeTime timestamp={task.created_at} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </TabSection>

    </div>
  )
}

// ─── Repository form schema ───────────────────────────────────────────────────

const repoSchema = z.object({
  slug: z
    .string()
    .min(1, 'Slug is required')
    .regex(SLUG_REGEX, 'Only lowercase letters, numbers, hyphens'),
  name: z.string().min(1, 'Name is required'),
  repo_url: z.string().min(1, 'Repo URL is required'),
  default_branch: z.string().min(1, 'Branch is required'),
  tech_stack: z.string().optional(),
  conventions_md: z.string().optional(),
})
type RepoFormValues = z.infer<typeof repoSchema>

// ─── Repositories Tab ─────────────────────────────────────────────────────────

function ProjectRepositoriesTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Repository | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Repository | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['repositories', projectId],
    queryFn: () => repositoriesApi.listByProject(projectId),
  })
  const repositories = data?.items ?? []

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<RepoFormValues>({
    resolver: zodResolver(repoSchema),
    defaultValues: { default_branch: 'main' },
  })

  function openCreate() {
    setEditing(null)
    reset({ slug: '', name: '', repo_url: '', default_branch: 'main', tech_stack: '', conventions_md: '' })
    setDrawerOpen(true)
  }

  function openEdit(repo: Repository) {
    setEditing(repo)
    reset({
      slug: repo.slug,
      name: repo.name,
      repo_url: repo.repo_url,
      default_branch: repo.default_branch,
      tech_stack: repo.tech_stack ?? '',
      conventions_md: repo.conventions_md ?? '',
    })
    setDrawerOpen(true)
  }

  const createMutation = useMutation({
    mutationFn: (data: RepoFormValues) => {
      const payload: RepositoryCreateRequest = {
        slug: data.slug,
        name: data.name,
        repo_url: data.repo_url,
        default_branch: data.default_branch,
        tech_stack: data.tech_stack || undefined,
        conventions_md: data.conventions_md || undefined,
      }
      return repositoriesApi.createInProject(projectId, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Repository created')
      setDrawerOpen(false)
    },
    onError: () => toast.error('Failed to create repository'),
  })

  const updateMutation = useMutation({
    mutationFn: (data: RepoFormValues) => {
      const payload: RepositoryUpdateRequest = {
        name: data.name,
        repo_url: data.repo_url,
        default_branch: data.default_branch,
        tech_stack: data.tech_stack || undefined,
        conventions_md: data.conventions_md || undefined,
      }
      return repositoriesApi.update(editing!.id, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Repository updated')
      setDrawerOpen(false)
    },
    onError: () => toast.error('Failed to update repository'),
  })

  const deleteMutation = useMutation({
    mutationFn: (repoId: string) => repositoriesApi.delete(repoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['repositories', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Repository removed')
      setDeleteTarget(null)
    },
    onError: () => toast.error('Failed to remove repository'),
  })

  function onSubmit(data: RepoFormValues) {
    if (editing) {
      updateMutation.mutate(data)
    } else {
      createMutation.mutate(data)
    }
  }

  const isPending = createMutation.isPending || updateMutation.isPending

  return (
    <>
      <TabSection
        title="Repositories"
        description="Repositories that belong to this project"
        actions={
          <button className="btn btn-secondary btn-sm" onClick={openCreate}>
            <Plus size={13} />
            New Repository
          </button>
        }
      >
        {isLoading ? (
          <div className="py-10 text-center text-text-muted text-[13px]">
            Loading repositories...
          </div>
        ) : repositories.length === 0 ? (
          <EmptyState
            icon={GitBranch}
            title="No repositories yet"
            description="Add a repository to start running tasks in this project"
            action={{ label: '+ New Repository', onClick: openCreate }}
          />
        ) : (
          <div className="space-y-3">
            {repositories.map((repo) => (
              <div
                key={repo.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-border bg-bg/50 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-[14px] font-semibold text-text-primary">
                      {repo.name}
                    </span>
                    <code className="rounded bg-bg border border-border px-1.5 py-0.5 text-[11px] font-mono text-text-secondary">
                      {repo.slug}
                    </code>
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent/20 bg-accent-light px-2 py-0.5 text-[11px] text-accent">
                      <GitBranch size={10} />
                      {repo.default_branch}
                    </span>
                    {repo.tech_stack && (
                      <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
                        {repo.tech_stack}
                      </span>
                    )}
                  </div>
                  <a
                    href={repo.repo_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[12px] text-text-muted hover:text-text-secondary truncate max-w-xs"
                  >
                    <ExternalLink size={10} />
                    {repo.repo_url.replace(/^https?:\/\//, '')}
                  </a>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEdit(repo)}
                  >
                    <Pencil size={12} />
                    Edit
                  </button>
                  <button
                    className="btn btn-secondary btn-sm text-red-600"
                    onClick={() => setDeleteTarget(repo)}
                  >
                    <Trash2 size={12} />
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </TabSection>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Repository' : 'New Repository'}
        subtitle={editing ? `Editing ${editing.slug}` : 'Add a repository to this project'}
        width={620}
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setDrawerOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit(onSubmit)}
              disabled={isPending}
            >
              {isPending
                ? editing ? 'Saving...' : 'Creating...'
                : editing ? 'Save Changes' : 'Create Repository'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Name *</label>
              <input
                className={`input ${errors.name ? 'input-error' : ''}`}
                placeholder="Backend API"
                {...register('name', {
                  onChange: editing
                    ? undefined
                    : (e) => setValue('slug', slugify(e.target.value)),
                })}
              />
              {errors.name && <p className="form-error">{errors.name.message}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Slug *</label>
              <input
                className={`input font-mono text-[13px] ${editing ? 'bg-bg text-text-muted' : ''} ${errors.slug ? 'input-error' : ''}`}
                readOnly={!!editing}
                {...register('slug')}
              />
              {errors.slug && <p className="form-error">{errors.slug.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Repo URL *</label>
              <input
                className={`input ${errors.repo_url ? 'input-error' : ''}`}
                placeholder="https://github.com/org/repo"
                {...register('repo_url')}
              />
              {errors.repo_url && <p className="form-error">{errors.repo_url.message}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Default Branch *</label>
              <input
                className={`input ${errors.default_branch ? 'input-error' : ''}`}
                placeholder="main"
                {...register('default_branch')}
              />
              {errors.default_branch && (
                <p className="form-error">{errors.default_branch.message}</p>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Tech Stack</label>
            <input
              className="input"
              placeholder="Python, FastAPI, PostgreSQL"
              {...register('tech_stack')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Repository Conventions (Markdown)</label>
            <p className="text-[11px] text-text-muted mb-1">
              Repository-specific conventions — supplements project-wide conventions
            </p>
            <textarea
              className="textarea textarea-mono"
              rows={6}
              placeholder="# Repo-specific conventions&#10;- ..."
              {...register('conventions_md')}
            />
          </div>
        </div>
      </Drawer>

      <Modal
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Remove Repository"
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary bg-red-600 hover:bg-red-700 border-red-600"
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Removing...' : 'Remove'}
            </button>
          </>
        }
      >
        <p className="text-[13px] text-text-secondary">
          Are you sure you want to remove{' '}
          <span className="font-semibold text-text-primary">{deleteTarget?.name}</span>?
          This will deactivate the repository — existing tasks won't be affected.
        </p>
      </Modal>
    </>
  )
}

// ─── Agents Tab ───────────────────────────────────────────────────────────────

function ProjectAgentsTab({
  projectId,
  assigned,
}: {
  projectId: string
  assigned: ProjectAgentBrief[]
}) {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [selectedAgentId, setSelectedAgentId] = useState('')
  const [selectedRole, setSelectedRole] = useState('developer')

  const { data: allAgentsData } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.list(),
  })
  const allAgents = allAgentsData?.items ?? []

  const addMutation = useMutation({
    mutationFn: (agentId: string) =>
      projectsApi.assignAgent(projectId, agentId, selectedRole),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Agent assigned')
      setAddOpen(false)
      setSelectedAgentId('')
    },
  })

  const removeMutation = useMutation({
    mutationFn: (agentId: string) =>
      projectsApi.removeAgent(projectId, agentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Agent removed')
    },
  })

  const availableAgents = allAgents.filter(
    (a) => !assigned.some((as) => as.id === a.id)
  )

  return (
    <TabSection
      title="Assigned Agents"
      description="Agents that can run tasks for this project"
      actions={
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setAddOpen(true)}
        >
          <UserPlus size={13} />
          Add Agent
        </button>
      }
    >
      {assigned.length === 0 && !addOpen ? (
        <p className="text-[13px] text-text-muted py-4 text-center">
          No agents assigned yet
        </p>
      ) : (
        <div className="space-y-2">
          {assigned.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center justify-between py-2 border-b border-border last:border-0"
            >
              <div className="flex items-center gap-3">
                <AgentAvatar slug={agent.slug} name={agent.name} size="sm" />
                <div>
                  <p className="text-[13px] font-medium">{agent.name}</p>
                  <p className="text-[11px] font-mono text-text-muted">
                    {agent.slug}
                    {agent.role && (
                      <span className="ml-2 text-text-secondary">· {agent.role}</span>
                    )}
                  </p>
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm text-red-600"
                onClick={() => removeMutation.mutate(agent.id)}
              >
                <Trash2 size={12} />
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <div className="mt-4 p-4 bg-bg rounded-[8px] border border-border">
          <p className="form-label mb-2">Select Agent</p>
          <div className="flex gap-2">
            <select
              className="select flex-1"
              value={selectedAgentId}
              onChange={(e) => setSelectedAgentId(e.target.value)}
            >
              <option value="">Choose agent...</option>
              {availableAgents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              className="select w-32"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
            >
              <option value="developer">Developer</option>
              <option value="reviewer">Reviewer</option>
              <option value="lead">Lead</option>
            </select>
            <button
              className="btn btn-primary btn-sm"
              onClick={() =>
                selectedAgentId && addMutation.mutate(selectedAgentId)
              }
              disabled={!selectedAgentId || addMutation.isPending}
            >
              Add
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </TabSection>
  )
}

// ─── Connections Tab ──────────────────────────────────────────────────────────

function ProjectConnectionsTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [newConnectionId, setNewConnectionId] = useState('')
  const [newPurpose, setNewPurpose] = useState<ConnectionPurpose>('git')

  const { data: overrides = [] } = useQuery({
    queryKey: ['projects', projectId, 'connections'],
    queryFn: () => projectsApi.getConnections(projectId),
  })

  const { data: allConnectionsData } = useQuery({
    queryKey: ['connections'],
    queryFn: () => connectionsApi.list(),
  })
  const allConnections = allConnectionsData?.items ?? []
  const filteredConnections = allConnections.filter((c) =>
    PURPOSE_PROVIDERS[newPurpose]?.includes(c.provider)
  )

  const addMutation = useMutation({
    mutationFn: () => {
      const existing = overrides.map((o) => ({
        purpose: o.purpose as ConnectionPurpose,
        connection_id: o.connection_id,
      }))
      const filtered = existing.filter((e) => e.purpose !== newPurpose)
      filtered.push({ purpose: newPurpose, connection_id: newConnectionId })
      return projectsApi.setConnections(projectId, filtered)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'connections'],
      })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Override added')
      setAddOpen(false)
    },
  })

  const removeMutation = useMutation({
    mutationFn: (purpose: ConnectionPurpose) =>
      projectsApi.removeConnection(projectId, purpose),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['projects', projectId, 'connections'],
      })
      queryClient.invalidateQueries({ queryKey: ['projects', projectId] })
      toast.success('Override removed')
    },
  })

  return (
    <TabSection
      title="Connection Overrides"
      description="Override default connections for this project"
      actions={
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setAddOpen(true)}
        >
          <Plus size={13} />
          Add Override
        </button>
      }
    >
      {overrides.length === 0 && !addOpen ? (
        <p className="text-[13px] text-text-muted py-4 text-center">
          No connection overrides configured
        </p>
      ) : (
        <div className="space-y-2">
          {overrides.map((conn: ProjectConnectionResponse) => (
            <div
              key={conn.purpose}
              className="flex items-center justify-between py-3 border-b border-border last:border-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-medium">{conn.connection_label}</p>
                  <span className="text-[11px] px-1.5 py-0.5 bg-bg border border-border rounded text-text-muted capitalize">
                    {conn.purpose}
                  </span>
                </div>
                <p className="text-[12px] text-text-muted">
                  {conn.connection_provider}
                </p>
              </div>
              <button
                className="btn btn-secondary btn-sm text-red-600"
                onClick={() =>
                  removeMutation.mutate(conn.purpose as ConnectionPurpose)
                }
              >
                <Trash2 size={12} />
                Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {addOpen && (
        <div className="mt-4 p-4 bg-bg rounded-[8px] border border-border space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Purpose</label>
              <select
                className="select"
                value={newPurpose}
                onChange={(e) => {
                  setNewPurpose(e.target.value as ConnectionPurpose)
                  setNewConnectionId('')
                }}
              >
                <option value="git">Git</option>
                <option value="notification">Notification</option>
                <option value="issue_tracker">Issue Tracker</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Connection</label>
              <select
                className="select"
                value={newConnectionId}
                onChange={(e) => setNewConnectionId(e.target.value)}
              >
                <option value="">Select...</option>
                {filteredConnections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label} ({c.provider})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => addMutation.mutate()}
              disabled={!newConnectionId || addMutation.isPending}
            >
              Add Override
            </button>
          </div>
        </div>
      )}
    </TabSection>
  )
}

// ─── Tasks Tab ────────────────────────────────────────────────────────────────

function ProjectTasksTab({
  projectId,
  onCreateTask,
}: {
  projectId: string
  onCreateTask: () => void
}) {
  const { data, isLoading } = useQuery({
    queryKey: ['projects', projectId, 'tasks'],
    queryFn: () => tasksApi.listByProject(projectId, { limit: 50 }),
  })

  const tasks = data?.items ?? []

  return (
    <TabSection
      title="Task History"
      description={`All tasks run for this project (${data?.total ?? 0} total)`}
      flush
      actions={
        <button className="btn btn-primary btn-sm" onClick={onCreateTask}>
          <Plus size={13} />
          New Task
        </button>
      }
    >
      {isLoading ? (
        <div className="px-5 py-10 text-center text-text-muted text-[13px]">
          Loading tasks...
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title="No tasks yet"
          description="Create the first task for this project"
          action={{ label: '+ New Task', onClick: onCreateTask }}
        />
      ) : (
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Agent</th>
              <th>Status</th>
              <th>Repository</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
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
                <td className="text-[12px] text-text-muted">
                  {task.repository?.name ?? '—'}
                </td>
                <td className="text-text-muted text-[12px]">
                  <RelativeTime timestamp={task.created_at} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </TabSection>
  )
}

// ---------------------------------------------------------------------------
// Slack Channels tab
// ---------------------------------------------------------------------------

function ProjectSlackChannelsTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [addOpen, setAddOpen] = useState(false)
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null)
  const [selectedChannelId, setSelectedChannelId] = useState<string>('')
  const [selectedChannelName, setSelectedChannelName] = useState<string>('')
  const [isDefaultOutbound, setIsDefaultOutbound] = useState(false)
  const [channelOptions, setChannelOptions] = useState<SlackChannelOption[]>([])
  const [loadingChannels, setLoadingChannels] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const { data: channels, isLoading } = useQuery({
    queryKey: ['slack-channels', projectId],
    queryFn: () => slackChannelsApi.listByProject(projectId),
  })

  const { data: connectionsData } = useQuery({
    queryKey: ['connections', { provider: 'slack' }],
    queryFn: () => connectionsApi.list({ provider: 'slack' }),
    enabled: addOpen,
  })
  const slackConnections = connectionsData?.items ?? []

  const deleteMutation = useMutation({
    mutationFn: (channelDbId: string) =>
      slackChannelsApi.delete(projectId, channelDbId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['slack-channels', projectId] })
      toast.success('Channel removed')
    },
    onError: () => toast.error('Failed to remove channel'),
  })

  const addMutation = useMutation({
    mutationFn: (data: ProjectSlackChannelCreateRequest) =>
      slackChannelsApi.create(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['slack-channels', projectId] })
      toast.success('Channel added')
      setAddOpen(false)
      setSelectedConnectionId(null)
      setSelectedChannelId('')
      setSelectedChannelName('')
      setIsDefaultOutbound(false)
      setChannelOptions([])
    },
    onError: (err) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      if (detail?.includes('already')) {
        toast.error('Bu kanal başka bir projeye bağlı. Önce o projeden kaldırın.')
      } else {
        toast.error('Failed to add channel')
      }
    },
  })

  const loadChannels = async (connectionId: string) => {
    setLoadingChannels(true)
    setListError(null)
    setChannelOptions([])
    setSelectedChannelId('')
    setSelectedChannelName('')
    try {
      const result = await connectionsApi.listSlackChannels(connectionId)
      setChannelOptions(result.channels ?? [])
    } catch {
      setListError("Slack kanalları yüklenemedi. Bot token'ını kontrol edin.")
    } finally {
      setLoadingChannels(false)
    }
  }

  const handleConnectionChange = (connectionId: string) => {
    setSelectedConnectionId(connectionId)
    if (connectionId) loadChannels(connectionId)
  }

  const handleChannelSelect = (channelId: string) => {
    setSelectedChannelId(channelId)
    const ch = channelOptions.find((c) => c.id === channelId)
    setSelectedChannelName(ch ? `#${ch.name}` : '')
  }

  const handleAdd = () => {
    if (!selectedConnectionId || !selectedChannelId) return
    addMutation.mutate({
      connection_id: selectedConnectionId,
      channel_id: selectedChannelId,
      channel_name: selectedChannelName,
      is_default_outbound: isDefaultOutbound,
    })
  }

  const getConnectionLabel = (connectionId: string) => {
    return (
      connectionsData?.items?.find((c) => c.id === connectionId)?.label ??
      connectionId
    )
  }

  return (
    <TabSection
      title="Slack Channels"
      description="Configure Slack channels for task intake and outbound notifications"
      actions={
        <button className="btn btn-primary btn-sm" onClick={() => setAddOpen(true)}>
          <Plus size={14} />
          Add Channel
        </button>
      }    >
      {isLoading ? (
        <div className="py-8 text-center text-text-muted text-[13px]">Loading...</div>
      ) : !channels || channels.length === 0 ? (
        <EmptyState
          title="No channels connected"
          description="Henüz kanal bağlanmamış. + Add Channel ile başlayın."
          action={{ label: '+ Add Channel', onClick: () => setAddOpen(true) }}
        />
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Channel</th>
                <th>Connection</th>
                <th>Default Outbound</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {channels.map((ch: ProjectSlackChannel) => (
                <tr key={ch.id} className="hover:bg-surface-muted">
                  <td className="text-[13px] font-medium text-text-primary">
                    {ch.channel_name ?? ch.channel_id}
                  </td>
                  <td className="text-[13px] text-text-secondary">
                    {getConnectionLabel(ch.connection_id)}
                  </td>
                  <td>
                    {ch.is_default_outbound ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                        ★ Default
                      </span>
                    ) : (
                      <span className="text-[12px] text-text-muted">—</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="btn btn-secondary btn-sm text-red-600"
                      onClick={() => {
                        if (confirm('Remove this channel?')) deleteMutation.mutate(ch.id)
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[12px] text-text-muted mt-3 flex items-center gap-1.5">
            <Info size={12} />
            A Slack channel can only be linked to one project. Both task intake and outbound notification channels are configured here.
          </p>
        </>
      )}

      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false)
          setSelectedConnectionId(null)
          setChannelOptions([])
          setListError(null)
        }}
        title="Add Slack Channel"
        size="sm"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              disabled={!selectedConnectionId || !selectedChannelId || addMutation.isPending}
              onClick={handleAdd}
            >
              {addMutation.isPending ? 'Adding...' : 'Add Channel'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {slackConnections.length === 0 ? (
            <div className="rounded-[8px] bg-amber-50 border border-amber-200 px-3 py-2.5 text-[13px] text-amber-800">
              Önce bir Slack bağlantısı oluşturun.
            </div>
          ) : (
            <>
              <div className="form-group">
                <label className="form-label">Slack Connection</label>
                <select
                  className="select"
                  value={selectedConnectionId ?? ''}
                  onChange={(e) => handleConnectionChange(e.target.value)}
                >
                  <option value="">Select connection...</option>
                  {slackConnections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {selectedConnectionId && (
                <div className="form-group">
                  <label className="form-label">Channel</label>
                  {loadingChannels ? (
                    <p className="text-[13px] text-text-muted">Loading channels...</p>
                  ) : listError ? (
                    <p className="text-[13px] text-red-600">{listError}</p>
                  ) : channelOptions.length === 0 ? (
                    <p className="text-[13px] text-text-muted">No channels found.</p>
                  ) : (
                    <select
                      className="select"
                      value={selectedChannelId}
                      onChange={(e) => handleChannelSelect(e.target.value)}
                    >
                      <option value="">Select channel...</option>
                      {channelOptions.map((c) => (
                        <option key={c.id} value={c.id}>
                          #{c.name}
                          {c.is_private ? ' 🔒' : ''}
                          {!c.is_member ? ' (not member)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div className="form-group">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-accent"
                    checked={isDefaultOutbound}
                    onChange={(e) => setIsDefaultOutbound(e.target.checked)}
                  />
                  <span className="text-[13px] text-text-primary">Set as default outbound channel</span>
                </label>
                <p className="text-[11px] text-text-muted mt-1 ml-6">
                  Tasks created outside of Slack will send completion notifications to this channel.
                </p>
              </div>
            </>
          )}
        </div>
      </Modal>
    </TabSection>
  )
}
