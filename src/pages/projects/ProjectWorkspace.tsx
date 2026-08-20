import { useEffect, useState } from 'react'
import {
  Link,
  NavLink,
  Navigate,
  Outlet,
  useParams,
  useSearchParams,
} from 'react-router-dom'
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
  AlertTriangle,
  Boxes,
  Target,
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
  LayoutDashboard,
  Network,
  GitPullRequest,
  Layers,
  Package,
  Rocket,
  Sparkles,
  Bot,
  History,
  Settings as SettingsIcon,
  Radar,
  Download,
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
import { projectsApi, agentsApi, connectionsApi, repositoriesApi, tasksApi, slackChannelsApi, systemApi } from '../../lib/api'
import { ImportRepositoriesModal } from '../../components/repositories/ImportRepositoriesModal'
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
import { useProjectWorkspace, type ProjectWorkspaceContext } from './projectWorkspaceContext'
import { AskDynamateChip, AskDynamatePanel } from '../../components/copilot/AskDynamatePanel'
import { ArchitectureTab } from './tabs/ArchitectureTab'
import { FindingsTab } from './tabs/FindingsTab'
import { ServiceCatalogue } from '../../components/catalogue/ServiceCatalogue'
import { ImpactAnalysis } from '../../components/impact/ImpactAnalysis'
import { PullRequestsTab } from './tabs/PullRequestsTab'
import { ChangeSetsTab } from './tabs/ChangeSetsTab'
import { EnvironmentsTab } from './tabs/EnvironmentsTab'
import { ReleasesTab } from './tabs/ReleasesTab'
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
  git: ['gitlab', 'github', 'bitbucket', 'azure_devops'],
  notification: ['slack', 'discord'],
  issue_tracker: ['jira', 'linear'],
}

type SectionKey =
  | 'overview'
  | 'services'
  | 'repositories'
  | 'architecture'
  | 'findings'
  | 'impact'
  | 'pull-requests'
  | 'change-sets'
  | 'environments'
  | 'releases'
  | 'agents'
  | 'tasks'
  | 'settings'

interface NavGroup {
  label: string
  items: {
    key: SectionKey
    label: string
    icon: typeof LayoutDashboard
    hint: string
  }[]
}

/**
 * Grouped by the question the engineer is asking, not by data model.
 * Understand -> what is this system; Deliver -> what is changing;
 * Automate -> who does the work; Configure -> how it is wired.
 */
const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { key: 'overview', label: 'Project Home', icon: LayoutDashboard, hint: 'What is happening in this system right now' },
    ],
  },
  {
    label: 'System',
    items: [
      { key: 'services', label: 'Services', icon: Boxes, hint: 'Which running components this system is made of' },
      { key: 'repositories', label: 'Repositories', icon: GitBranch, hint: 'Where the source code is' },
      { key: 'architecture', label: 'Architecture', icon: Network, hint: 'How the components are connected' },
      { key: 'findings', label: 'Findings', icon: AlertTriangle, hint: 'What is inconsistent' },
    ],
  },
  {
    label: 'Changes',
    items: [
      { key: 'change-sets', label: 'Change Sets', icon: Layers, hint: 'Multi-repository plans, in dependency order' },
      { key: 'pull-requests', label: 'Pull Requests', icon: GitPullRequest, hint: 'Which code changes are active' },
      { key: 'impact', label: 'Impact', icon: Target, hint: 'What a change reaches, before you make it' },
    ],
  },
  {
    label: 'Delivery',
    items: [
      { key: 'environments', label: 'Environments', icon: Rocket, hint: 'What is running where' },
      { key: 'releases', label: 'Releases', icon: Package, hint: 'What we are shipping, and what we shipped' },
    ],
  },
  {
    label: 'Automation',
    items: [
      { key: 'agents', label: 'Agents', icon: Bot, hint: 'Which automations exist' },
      // Named for what the page it opens calls itself. The IA proposal said
      // "Runs"; the sidebar then said one thing and the heading another, and
      // someone looking for Task History could not find it and had no reason to
      // click Runs to discover it was there.
      { key: 'tasks', label: 'Task History', icon: History, hint: 'Everything agents have run for this project' },
    ],
  },
  {
    label: 'Configure',
    items: [
      { key: 'settings', label: 'Settings', icon: SettingsIcon, hint: 'Conventions, connections, and Slack' },
    ],
  },
]

const ALL_SECTIONS = NAV_GROUPS.flatMap((group) => group.items)

/** Old ?tab= links (and bookmarks) still resolve to the new section routes. */
const LEGACY_TAB_ROUTES: Record<string, SectionKey> = {
  overview: 'overview',
  // Renamed in the IA cleanup; bookmarks and Slack links still resolve.
  system: 'architecture',
  architecture: 'architecture',
  findings: 'findings',
  releases: 'environments',
  environments: 'environments',
  services: 'services',
  impact: 'impact',
  repositories: 'repositories',
  pull_requests: 'pull-requests',
  change_sets: 'change-sets',
  copilot: 'overview',
  ask: 'overview',
  agents: 'agents',
  connections: 'settings',
  slack_channels: 'settings',
  tasks: 'tasks',
  settings: 'settings',
}

export function ProjectWorkspace() {
  const { projectId: id } = useParams<{ projectId: string }>()
  const [searchParams] = useSearchParams()

  const { data: project, isLoading, isError } = useQuery({
    queryKey: ['projects', id],
    queryFn: () => projectsApi.get(id!),
    enabled: !!id,
  })

  const { data: system } = useQuery({
    queryKey: ['system', id, 'current'],
    queryFn: () => systemApi.current(id!),
    enabled: !!id,
    retry: false,
  })

  const legacyTab = searchParams.get('tab')
  if (legacyTab) {
    const target = LEGACY_TAB_ROUTES[legacyTab] ?? 'overview'
    const suffix = legacyTab === 'copilot' || legacyTab === 'ask' ? '?ask=1' : ''
    return <Navigate to={`/projects/${id}/${target}${suffix}`} replace />
  }

  if (isLoading) {
    return (
      <div className="py-20 text-center text-text-muted text-[13px]">
        Loading project...
      </div>
    )
  }

  if (isError || !project) {
    return (
      <div className="py-20 text-center">
        <p className="text-[14px] font-semibold text-text-primary">Project not found</p>
        <p className="mt-1 text-[13px] text-text-muted">
          It may have been removed, or it belongs to another workspace.
        </p>
        <Link to="/projects" className="btn btn-secondary mt-4">
          Back to Projects
        </Link>
      </div>
    )
  }

  return (
    <ProjectWorkspaceView
      key={project.id}
      project={project}
      snapshotStatus={system?.status ?? 'never_scanned'}
      snapshotCompletedAt={system?.snapshot?.completed_at ?? null}
    />
  )
}

function ProjectWorkspaceView({
  project,
  snapshotStatus,
  snapshotCompletedAt,
}: {
  project: Project
  snapshotStatus: string
  snapshotCompletedAt?: string | null
}) {
  const [searchParams] = useSearchParams()
  const [newTaskOpen, setNewTaskOpen] = useState(false)
  const askFromUrl = searchParams.get('ask') === '1'
  const [askOpen, setAskOpen] = useState(
    () =>
      askFromUrl ||
      window.sessionStorage.getItem(`dynamate.ask.open.${project.id}`) === 'true'
  )

  const { data: catalogue } = useQuery({
    queryKey: ['catalogue', project.id],
    queryFn: () => systemApi.catalogue(project.id),
    retry: false,
    staleTime: 60_000,
  })
  const { data: findings } = useQuery({
    queryKey: ['system-findings', project.id],
    queryFn: () => systemApi.findings(project.id),
    retry: false,
    staleTime: 60_000,
  })
  const { data: currentSystem } = useQuery({
    queryKey: ['system', project.id, 'current'],
    queryFn: () => systemApi.current(project.id),
    staleTime: 30_000,
  })
  const { data: projectTasks } = useQuery({
    queryKey: ['tasks', project.id, 'count'],
    queryFn: () => tasksApi.listByProject(project.id, { limit: 1 }),
    staleTime: 30_000,
  })

  if (askFromUrl) {
    window.sessionStorage.setItem(`dynamate.ask.open.${project.id}`, 'true')
    const next = new URLSearchParams(searchParams)
    next.delete('ask')
    const search = next.toString()
    return <Navigate to={{ search: search ? `?${search}` : '' }} replace />
  }

  function persistAsk(open: boolean) {
    setAskOpen(open)
    window.sessionStorage.setItem(`dynamate.ask.open.${project.id}`, String(open))
  }

  // An empty section should look empty and a full one full. Only what is cheap
  // to know: these keys are the ones the screens themselves use, so the cache is
  // shared rather than doubled. Open pull requests are deliberately absent — that
  // count costs a call out to the provider on every project page.
  const counts: Partial<Record<SectionKey, number>> = {
    repositories: project.repositories?.length ?? 0,
    agents: project.agents?.length ?? 0,
    services: catalogue?.total,
    findings: findings?.total,
    architecture: currentSystem?.entity_count,
    tasks: projectTasks?.total,
  }

  return (
    <div className={cn('min-h-screen', askOpen && 'lg:pr-[400px]')}>
      <div className="px-4 py-5 sm:px-6 lg:pl-8 lg:pr-6">
        <Link
          to="/projects"
          className="mb-4 inline-flex items-center gap-1 text-[13px] text-text-secondary hover:text-text-primary"
        >
          <ArrowLeft size={13} /> Back to Projects
        </Link>

        <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate">{project.name}</h1>
              <span className="rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[11px] font-semibold text-accent">
                Software system
              </span>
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
              <SnapshotPill status={snapshotStatus} completedAt={snapshotCompletedAt} />
            </div>
            <p className="text-[13px] text-text-muted font-mono">{project.slug}</p>
            {project.description && (
              <p className="mt-1 max-w-2xl text-[13px] text-text-secondary">{project.description}</p>
            )}
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <button
              type="button"
              className={cn('btn', askOpen ? 'btn-primary' : 'btn-secondary')}
              onClick={() => persistAsk(!askOpen)}
            >
              <Sparkles size={14} />
              Ask Dynamate
            </button>
            <button className="btn btn-primary" onClick={() => setNewTaskOpen(true)}>
              <Plus size={15} />
              New Task
            </button>
          </div>
        </div>

        <div className="lg:grid lg:grid-cols-[212px_minmax(0,1fr)] lg:gap-6">
          <ProjectSectionNav projectId={project.id} counts={counts} />

          <div className="min-w-0">
            <Outlet
              context={
                {
                  project,
                  openNewTask: () => setNewTaskOpen(true),
                } satisfies ProjectWorkspaceContext
              }
            />
          </div>
        </div>
      </div>

      {askOpen && (
        <AskDynamatePanel
          key={project.id}
          projectId={project.id}
          projectName={project.name}
          snapshotStatus={snapshotStatus}
          open={askOpen}
          onClose={() => persistAsk(false)}
        />
      )}

      {!askOpen && <AskDynamateChip onClick={() => persistAsk(true)} />}

      <NewTaskModal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        initialProjectSlug={project.slug}
      />
    </div>
  )
}

// ─── Workspace chrome ─────────────────────────────────────────────────────────

const SNAPSHOT_LABELS: Record<string, { label: string; className: string }> = {
  completed: { label: 'Snapshot fresh', className: 'border-green-200 bg-green-50 text-green-700' },
  fresh: { label: 'Snapshot fresh', className: 'border-green-200 bg-green-50 text-green-700' },
  running: { label: 'Scanning…', className: 'border-accent/30 bg-accent-light text-accent' },
  queued: { label: 'Scan queued', className: 'border-accent/30 bg-accent-light text-accent' },
  stale: { label: 'Snapshot stale', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  failed: { label: 'Scan failed', className: 'border-red-200 bg-red-50 text-red-700' },
  never_scanned: { label: 'Never scanned', className: 'border-border bg-surface-muted text-text-muted' },
}

/**
 * When the map was last built — not whether it is current.
 *
 * This used to read "Snapshot fresh" whenever the last scan had completed, which
 * claimed something nothing checks: a completed scan says the scan finished, not
 * that the repositories have stood still since. Nothing compares the snapshot's
 * commits against the branches today, so the honest thing to show is the age.
 */
function SnapshotPill({ status, completedAt }: { status: string; completedAt?: string | null }) {
  const meta = SNAPSHOT_LABELS[status] ?? SNAPSHOT_LABELS.never_scanned
  const now = useNow(60_000)
  const age = completedAt ? now - new Date(completedAt).getTime() : null
  const isScanned = status === 'completed' || status === 'fresh'
  const label = isScanned && age !== null ? `Scanned ${formatAge(age)}` : meta.label
  const className =
    isScanned && age !== null && age > 24 * 3_600_000
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : meta.className
  return (
    <span
      title={completedAt ? `Last scan completed ${new Date(completedAt).toLocaleString()}` : undefined}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium',
        className
      )}
    >
      <Radar size={10} />
      {label}
    </span>
  )
}

/**
 * The current time, refreshed on an interval.
 *
 * Reading the clock during render is impure — the same props would produce a
 * different result on any re-render — and an age computed once would sit at
 * "Scanned 1h ago" indefinitely. Held in state, it is both pure and true.
 */
function useNow(intervalMs: number): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

function formatAge(ms: number): string {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.round(hours / 24)}d ago`
}

function ProjectSectionNav({
  projectId,
  counts,
}: {
  projectId: string
  counts: Partial<Record<SectionKey, number>>
}) {
  return (
    <nav
      aria-label="Project sections"
      className="mb-5 lg:mb-0 lg:sticky lg:top-5 lg:self-start"
    >
      {/* Mobile: single horizontal strip so the rail never eats vertical space */}
      <div className="-mx-4 overflow-x-auto px-4 pb-1 lg:hidden">
        <div className="flex w-max items-center gap-1 border-b border-border">
          {ALL_SECTIONS.map((item) => (
            <NavLink
              key={item.key}
              to={`/projects/${projectId}/${item.key}`}
              className={({ isActive }) =>
                cn(
                  '-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-[13px] transition-colors',
                  isActive
                    ? 'border-accent font-medium text-text-primary'
                    : 'border-transparent text-text-secondary hover:text-text-primary'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </div>

      {/* Desktop: grouped rail */}
      <div className="hidden lg:block">
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="mb-4 last:mb-0">
            <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-text-muted">
              {group.label}
            </p>
            <div className="space-y-px">
              {group.items.map((item) => {
                const count = counts[item.key]
                return (
                  <NavLink
                    key={item.key}
                    to={`/projects/${projectId}/${item.key}`}
                    title={item.hint}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 rounded-[8px] px-2.5 py-1.5 text-[13px] transition-colors',
                        isActive
                          ? 'bg-accent-light font-semibold text-accent ring-1 ring-accent/20'
                          : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                      )
                    }
                  >
                    <item.icon size={14} className="flex-shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {count != null && count > 0 && (
                      <span className="rounded-full border border-border bg-bg px-1.5 text-[10px] text-text-muted">
                        {count}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  )
}

// ─── Section routes ───────────────────────────────────────────────────────────

export function ProjectOverviewSection() {
  const { project } = useProjectWorkspace()
  return <ProjectOverviewTab project={project} />
}

export function ProjectArchitectureSection() {
  const { project } = useProjectWorkspace()
  return <ArchitectureTab projectId={project.id} />
}

export function ProjectFindingsSection() {
  const { project } = useProjectWorkspace()
  return <FindingsTab projectId={project.id} />
}

export function ProjectServicesSection() {
  const { project } = useProjectWorkspace()
  return (
    <TabSection
      title="Services"
      description="Every deployable process in the published snapshot, read from the code that declares it"
    >
      <ServiceCatalogue projectId={project.id} />
    </TabSection>
  )
}

export function ProjectImpactSection() {
  const { project } = useProjectWorkspace()
  const [searchParams] = useSearchParams()
  return (
    <TabSection
      title="Impact"
      description="Trace a change out to the repositories, modules and environments it reaches"
    >
      {/* Keyed on the seeds so following a second link remounts with them, rather
          than leaving the previous answer on screen. */}
      <ImpactAnalysis key={searchParams.get('seeds') ?? ''} projectId={project.id} />
    </TabSection>
  )
}

export function ProjectRepositoriesSection() {
  const { project } = useProjectWorkspace()
  return <ProjectRepositoriesTab projectId={project.id} />
}

export function ProjectPullRequestsSection() {
  const { project } = useProjectWorkspace()
  return <PullRequestsTab projectId={project.id} />
}

export function ProjectChangeSetsSection() {
  const { project } = useProjectWorkspace()
  return <ChangeSetsTab projectId={project.id} />
}

export function ProjectReleasesSection() {
  const { project } = useProjectWorkspace()
  return <EnvironmentsTab projectId={project.id} />
}

export function ProjectAskRedirect() {
  const { projectId } = useParams<{ projectId: string }>()
  return <Navigate to={`/projects/${projectId}/overview?ask=1`} replace />
}

export function ProjectAgentsSection() {
  const { project } = useProjectWorkspace()
  return <ProjectAgentsTab projectId={project.id} assigned={project.agents ?? []} />
}

export function ProjectTasksSection() {
  const { project, openNewTask } = useProjectWorkspace()
  return <ProjectTasksTab projectId={project.id} onCreateTask={openNewTask} />
}

export function ProjectReleasesListSection() {
  const { project } = useProjectWorkspace()
  return <ReleasesTab projectId={project.id} />
}

export function ProjectSettingsSection() {
  const { project } = useProjectWorkspace()
  const queryClient = useQueryClient()

  const { register, handleSubmit } = useForm({
    values: {
      name: project.name,
      slug: project.slug,
      description: project.description ?? '',
      conventions_md: project.conventions_md ?? '',
      is_active: project.is_active,
    },
  })

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      const payload: ProjectUpdateRequest = {
        name: data.name as string,
        description: (data.description as string) || undefined,
        conventions_md: (data.conventions_md as string) || undefined,
        is_active: data.is_active as boolean,
      }
      return projectsApi.update(project.id, payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', project.id] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project saved')
    },
    onError: () => toast.error('Failed to save'),
  })

  return (
    <div className="space-y-4">
      <TabSection
        title="General"
        description="Name, description, and the conventions injected into every task"
      >
        <form
          onSubmit={handleSubmit((d) => updateMutation.mutate(d as Record<string, unknown>))}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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

      <ProjectConnectionsTab projectId={project.id} />

      <ProjectSlackChannelsTab projectId={project.id} />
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

// ─── System summary ───────────────────────────────────────────────────────────

/**
 * The first thing shown on a project: what we deterministically know about the
 * system, and the one action (scan) that unlocks every other section.
 */
function SystemSummaryStrip({ project }: { project: Project }) {
  const queryClient = useQueryClient()

  const { data: system } = useQuery({
    queryKey: ['system', project.id, 'current'],
    queryFn: () => systemApi.current(project.id),
    retry: false,
  })

  const scanMutation = useMutation({
    mutationFn: () => systemApi.createScan(project.id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['system', project.id] })
      toast.success('System scan queued')
    },
    onError: () => toast.error('Failed to start scan'),
  })

  const status = system?.status ?? 'never_scanned'
  const scanned = status === 'completed' || status === 'fresh' || status === 'stale'
  const repoCount = project.repositories?.length ?? 0

  return (
    <div className="card">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold">System snapshot</h2>
          <p className="mt-0.5 text-[13px] text-text-secondary">
            {scanned
              ? 'Dependency intelligence below is derived from this snapshot.'
              : 'Run a scan to unlock the system map, PR impact, and release readiness.'}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          <SnapshotPill status={status} />
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => scanMutation.mutate()}
            disabled={scanMutation.isPending || repoCount === 0}
            title={repoCount === 0 ? 'Add a repository first' : 'Scan this system'}
          >
            <Radar size={13} />
            {scanMutation.isPending ? 'Queuing…' : 'Scan now'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SummaryStat label="Repositories" value={repoCount} to={`/projects/${project.id}/repositories`} />
        <SummaryStat label="Entities" value={system?.entity_count ?? 0} to={`/projects/${project.id}/system`} />
        <SummaryStat label="Relationships" value={system?.relationship_count ?? 0} to={`/projects/${project.id}/system`} />
        <SummaryStat label="Agents" value={project.agents?.length ?? 0} to={`/projects/${project.id}/agents`} />
      </div>

      {repoCount === 0 && (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-text-muted">
          <Info size={12} />
          Add at least one repository before scanning.
        </p>
      )}
    </div>
  )
}

function SummaryStat({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <Link
      to={to}
      className="rounded-lg border border-border bg-bg/50 px-3 py-2 transition-colors hover:border-accent/40 hover:bg-accent-light/40"
    >
      <p className="text-[11px] uppercase tracking-wide text-text-muted">{label}</p>
      <p className="text-[18px] font-semibold text-text-primary">{value}</p>
    </Link>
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
      <SystemSummaryStrip project={project} />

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

const REPO_PAGE_SIZE = 25

/** Waits for typing to settle so each keystroke is not its own request. */
function useDebounced<T>(value: T, delayMs: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delayMs)
    return () => clearTimeout(timer)
  }, [value, delayMs])
  return settled
}

function ProjectRepositoriesTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Repository | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Repository | null>(null)
  const [importOpen, setImportOpen] = useState(false)
  const [page, setPage] = useState(0)
  const [search, setSearch] = useState('')
  const query = useDebounced(search, 250)

  // Paginated and filtered server-side: the endpoint defaults to limit=50, so a
  // project with 92 repositories silently rendered 50 and gave no hint the rest
  // existed — and filtering only the loaded page would repeat the mistake.
  const { data, isLoading } = useQuery({
    queryKey: ['repositories', projectId, page, query],
    queryFn: () =>
      repositoriesApi.listByProject(projectId, {
        q: query || undefined,
        limit: REPO_PAGE_SIZE,
        offset: page * REPO_PAGE_SIZE,
      }),
    placeholderData: (previous) => previous,
  })
  const { data: current } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId),
  })
  const repositories = data?.items ?? []
  const total = data?.total ?? 0
  const pageCount = Math.max(1, Math.ceil(total / REPO_PAGE_SIZE))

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
          <div className="flex items-center gap-2">
            {total > 0 && (
              <span className="hidden text-[12px] text-text-muted sm:inline">
                {total} {total === 1 ? 'repository' : 'repositories'}
                {query ? ' matching' : ''}
              </span>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => setImportOpen(true)}>
              <Download size={13} />
              Import
            </button>
            <button className="btn btn-secondary btn-sm" onClick={openCreate}>
              <Plus size={13} />
              New Repository
            </button>
          </div>
        }
      >
        <input
          className="input mb-3"
          placeholder="Search repositories by name, slug or URL…"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(0)
          }}
        />
        {isLoading ? (
          <div className="py-10 text-center text-text-muted text-[13px]">
            Loading repositories...
          </div>
        ) : repositories.length === 0 ? (
          query ? (
            <p className="py-10 text-center text-[13px] text-text-muted">
              No repository matches “{query}”.
            </p>
          ) : (
            <EmptyState
              icon={GitBranch}
              title="No repositories yet"
              description="Import them from this project's git connection, or add one by hand"
              action={{ label: 'Import from provider', onClick: () => setImportOpen(true) }}
            />
          )
        ) : (
          <div className="space-y-3">
            {repositories.map((repo) => (
              <div
                key={repo.id}
                className="flex items-start justify-between gap-4 rounded-lg border border-border bg-bg/50 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <Link
                      to={`/projects/${projectId}/repositories/${repo.id}`}
                      className="text-[14px] font-semibold text-text-primary hover:text-accent"
                    >
                      {repo.name}
                    </Link>
                    <code className="rounded bg-bg border border-border px-1.5 py-0.5 text-[11px] font-mono text-text-secondary">
                      {repo.slug}
                    </code>
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent/20 bg-accent-light px-2 py-0.5 text-[11px] text-accent">
                      <GitBranch size={10} />
                      {repo.default_branch}
                    </span>
                    {current?.repositories?.find((item) => item.repository_id === repo.id)?.commit_sha && (
                      <span className="rounded-full border border-border bg-bg px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                        {current.repositories.find((item) => item.repository_id === repo.id)!.commit_sha.slice(0, 10)}
                      </span>
                    )}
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
            {pageCount > 1 && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-[12px] text-text-muted">
                  Rows {page * REPO_PAGE_SIZE + 1}–
                  {Math.min((page + 1) * REPO_PAGE_SIZE, total)} of {total}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <span className="text-[12px] text-text-muted">
                    {page + 1} / {pageCount}
                  </span>
                  <button
                    className="btn btn-secondary btn-sm"
                    disabled={page >= pageCount - 1}
                    onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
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

      <ImportRepositoriesModal
        projectId={projectId}
        open={importOpen}
        onClose={() => setImportOpen(false)}
      />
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
