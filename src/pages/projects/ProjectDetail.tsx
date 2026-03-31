import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  useQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ArrowLeft, Plus, Trash2, UserPlus } from 'lucide-react'
import { projectsApi, agentsApi, connectionsApi } from '../../lib/api'
import { AgentAvatar } from '../../components/ui/AgentAvatar'
import { cn } from '../../lib/utils'
import type {
  ProjectUpdateRequest,
  ProjectAgentBrief,
  ProjectConnectionResponse,
  ConnectionPurpose,
  ConnectionProvider,
} from '../../types'

const PURPOSE_PROVIDERS: Record<ConnectionPurpose, ConnectionProvider[]> = {
  git: ['gitlab', 'github', 'bitbucket'],
  notification: ['slack', 'discord'],
  issue_tracker: ['jira', 'linear'],
}

type Tab = 'general' | 'agents' | 'connections' | 'tasks'

export function ProjectDetail() {
  const { id } = useParams<{ id: string }>()
  const [activeTab, setActiveTab] = useState<Tab>('general')
  const queryClient = useQueryClient()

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
          repo_url: project.repo_url ?? '',
          default_branch: project.default_branch ?? 'main',
          tech_stack: project.tech_stack ?? '',
          conventions_md: project.conventions_md ?? '',
          is_active: project.is_active,
        }
      : undefined,
  })

  const updateMutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      const payload: ProjectUpdateRequest = {
        name: data.name as string,
        repo_url: data.repo_url as string,
        default_branch: data.default_branch as string,
        tech_stack: (data.tech_stack as string) || undefined,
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
    { key: 'general', label: 'General' },
    { key: 'agents', label: 'Agents' },
    { key: 'connections', label: 'Connection Overrides' },
    { key: 'tasks', label: 'Task History' },
  ]

  return (
    <div>
      <Link
        to="/projects"
        className="inline-flex items-center gap-1 text-[13px] text-text-secondary hover:text-text-primary mb-4"
      >
        <ArrowLeft size={13} /> Back to Projects
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1>{project.name}</h1>
          <p className="text-[13px] text-text-muted font-mono">{project.slug}</p>
        </div>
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

      <div className="flex items-center gap-1 border-b border-[#E8E6E0] mb-6">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={cn(
              'px-4 py-2.5 text-[13px] border-b-2 -mb-px transition-colors',
              activeTab === key
                ? 'border-[#0F0F0E] text-text-primary font-medium'
                : 'border-transparent text-text-secondary hover:text-text-primary'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'general' && (
        <div className="card max-w-2xl">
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
                    className="input font-mono text-[13px] bg-[#F8F7F4] text-text-muted"
                    readOnly
                    {...register('slug')}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Repo URL</label>
                  <input
                    className="input"
                    placeholder="https://gitlab.com/org/repo"
                    {...register('repo_url')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Default Branch</label>
                  <input
                    className="input"
                    placeholder="main"
                    {...register('default_branch')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Tech Stack</label>
                <input
                  className="input"
                  placeholder="Python, Django, PostgreSQL, Redis"
                  {...register('tech_stack')}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Conventions (Markdown)</label>
                <p className="text-[11px] text-text-muted mb-1">
                  Project-specific coding conventions injected into each task context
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
                    className="w-4 h-4 accent-[#0F0F0E]"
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
        </div>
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
      {activeTab === 'tasks' && <ProjectTasksTab />}
    </div>
  )
}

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
    <div className="card max-w-2xl">
      <div className="flex items-center justify-between mb-4">
        <h2>Assigned Agents</h2>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setAddOpen(true)}
        >
          <UserPlus size={13} />
          Add Agent
        </button>
      </div>

      {assigned.length === 0 ? (
        <p className="text-[13px] text-text-muted py-4 text-center">
          No agents assigned yet
        </p>
      ) : (
        <div className="space-y-2">
          {assigned.map((agent) => (
            <div
              key={agent.id}
              className="flex items-center justify-between py-2 border-b border-[#E8E6E0] last:border-0"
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
        <div className="mt-4 p-4 bg-[#F8F7F4] rounded-[8px] border border-[#E8E6E0]">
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
    </div>
  )
}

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
    <div className="card max-w-2xl">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="mb-0.5">Connection Overrides</h2>
          <p className="text-[12px] text-text-muted">
            Override default connections for this project
          </p>
        </div>
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setAddOpen(true)}
        >
          <Plus size={13} />
          Add Override
        </button>
      </div>

      {overrides.length === 0 ? (
        <p className="text-[13px] text-text-muted py-4 text-center">
          No connection overrides configured
        </p>
      ) : (
        <div className="space-y-2">
          {overrides.map((conn: ProjectConnectionResponse) => (
            <div
              key={conn.purpose}
              className="flex items-center justify-between py-3 border-b border-[#E8E6E0] last:border-0"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-[13px] font-medium">{conn.connection_label}</p>
                  <span className="text-[11px] px-1.5 py-0.5 bg-[#F8F7F4] border border-[#E8E6E0] rounded text-text-muted capitalize">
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
        <div className="mt-4 p-4 bg-[#F8F7F4] rounded-[8px] border border-[#E8E6E0] space-y-3">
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
    </div>
  )
}

function ProjectTasksTab() {
  return (
    <div className="card">
      <h2 className="mb-4">Task History</h2>
      <p className="text-[13px] text-text-muted text-center py-8">
        Task history for this project will appear here.{' '}
        <Link to="/tasks" className="underline">
          View all tasks →
        </Link>
      </p>
    </div>
  )
}
