import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { X, Plus, ChevronDown, ChevronUp, AlertTriangle, GitBranch, User } from 'lucide-react'
import { tasksApi, agentsApi, projectsApi, modelEndpointsApi } from '../../lib/api'
import { apiErrorDetail } from '../../lib/apiError'
import { CLI_OPTIONS, NO_GATEWAY, cliOption, endpointLabel } from '../../domain/runSetup'
import { AgentAvatar } from '../../components/ui/AgentAvatar'
import { Drawer } from '../../components/ui/Drawer'
import { RichSelect } from '../../components/ui/RichSelect'
import { cn } from '../../lib/utils'
import type { Agent, AgentCli, ModelEndpoint, TaskKind } from '../../types'

const DEFAULT_KIND: TaskKind = 'coding'

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  kind: z.enum(['coding', 'review', 'investigation']).default(DEFAULT_KIND),
  agent_slug: z.string().min(1, 'Agent is required'),
  project_slug: z.string().optional(),
  repository_slug: z.string().optional(),
  repo_url: z.string().optional(),
  branch_from: z.string().optional(),
  // Empty: the task is run with its agent's CLI and model.
  cli: z.enum(['', 'claude_code', 'jcode', 'opencode', 'pi']).optional(),
  model_endpoint_id: z.string().optional(),
})

// The schema fills in `kind`, so what the form holds (input) and what it
// submits after validation (output) differ — react-hook-form needs both.
type FormInput = z.input<typeof schema>
type FormValues = z.output<typeof schema>

/** The model an agent runs with, for the choice that leaves the model to the agent. */
function modelOf(agent: Agent, endpoints: ModelEndpoint[]): string {
  if (!agent.model_endpoint_id) return NO_GATEWAY
  const endpoint = endpoints.find((e) => e.id === agent.model_endpoint_id)
  return endpoint ? endpointLabel(endpoint) : 'its model endpoint'
}

interface NewTaskModalProps {
  open: boolean
  onClose: () => void
  initialProjectSlug?: string
}

export function NewTaskModal({ open, onClose, initialProjectSlug }: NewTaskModalProps) {
  const [relatedFiles, setRelatedFiles] = useState<string[]>([])
  const [acceptanceCriteria, setAcceptanceCriteria] = useState<string[]>([])
  const [fileInput, setFileInput] = useState('')
  const [criterionInput, setCriterionInput] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const handleClose = () => {
    reset({ branch_from: 'main', kind: DEFAULT_KIND, project_slug: initialProjectSlug ?? '' })
    setRelatedFiles([])
    setAcceptanceCriteria([])
    setShowAdvanced(false)
    setFileInput('')
    setCriterionInput('')
    mutation.reset()
    onClose()
  }

  const { data: agentsData } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.list(),
    enabled: open,
  })
  const agents = agentsData?.items ?? []

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
    enabled: open,
  })
  const projects = projectsData?.items ?? []

  const { data: endpointsData } = useQuery({
    queryKey: ['model-endpoints'],
    queryFn: () => modelEndpointsApi.list(),
    enabled: open,
  })
  const endpoints = endpointsData?.items ?? []

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { branch_from: 'main', kind: DEFAULT_KIND, project_slug: initialProjectSlug ?? '' },
  })

  // When the drawer opens with an initial project slug, seed the form field
  useEffect(() => {
    if (open && initialProjectSlug) {
      setValue('project_slug', initialProjectSlug, { shouldValidate: false })
    }
  }, [open, initialProjectSlug])

  const selectedProjectSlug = watch('project_slug')
  const selectedAgentSlug = watch('agent_slug')
  const selectedProject = projects.find((p) => p.slug === selectedProjectSlug)
  const projectRepos = selectedProject?.repositories ?? []

  // Agents available in the current context:
  // - If a project is selected → only the agents assigned to that project (matched from full list)
  // - Otherwise → all agents
  const projectAgentSlugs = selectedProject?.agents.map((a) => a.slug) ?? []
  const availableAgents: Agent[] = selectedProject
    ? agents.filter((a) => projectAgentSlugs.includes(a.slug))
    : agents

  // What the chosen agent runs with: named in the choices that leave it to the agent.
  const selectedAgent = agents.find((a) => a.slug === selectedAgentSlug)
  const agentsCli = selectedAgent ? `: ${cliOption(selectedAgent.cli).label}` : ''
  const agentsModel = selectedAgent ? `: ${modelOf(selectedAgent, endpoints)}` : ''

  const hasNoProjectAgents = !!selectedProjectSlug && availableAgents.length === 0
  const hasOneProjectAgent = !!selectedProjectSlug && availableAgents.length === 1

  // When project changes: auto-set repo and agent
  useEffect(() => {
    if (!selectedProjectSlug) {
      setValue('repository_slug', '')
      return
    }
    if (projectRepos.length === 1) {
      setValue('repository_slug', projectRepos[0].slug)
    } else {
      setValue('repository_slug', '')
    }
  }, [selectedProjectSlug, projectRepos.length])

  useEffect(() => {
    if (!selectedProjectSlug) return
    if (availableAgents.length === 1) {
      setValue('agent_slug', availableAgents[0].slug, { shouldValidate: true })
    } else if (availableAgents.length > 1) {
      // Clear agent selection so user consciously picks one from the filtered list
      const currentSlug = watch('agent_slug')
      if (!availableAgents.find((a) => a.slug === currentSlug)) {
        setValue('agent_slug', '', { shouldValidate: false })
      }
    }
  }, [selectedProjectSlug, availableAgents.length])

  const hasNoRepos = !!selectedProjectSlug && projectRepos.length === 0
  const hasOneRepo = !!selectedProjectSlug && projectRepos.length === 1
  const hasManyRepos = !!selectedProjectSlug && projectRepos.length > 1

  const mutation = useMutation({
    mutationFn: (data: FormValues) =>
      tasksApi.create({
        title: data.title,
        description: data.description || undefined,
        kind: data.kind,
        agent_slug: data.agent_slug || undefined,
        project_slug: data.project_slug || undefined,
        repository_slug: data.repository_slug || undefined,
        repo_url: data.repo_url || undefined,
        branch_from: data.branch_from || undefined,
        cli: (data.cli || undefined) as AgentCli | undefined,
        model_endpoint_id: data.model_endpoint_id || undefined,
        context: {
          related_files: relatedFiles.length > 0 ? relatedFiles : undefined,
          acceptance_criteria:
            acceptanceCriteria.length > 0 ? acceptanceCriteria : undefined,
        },
      }),
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task created successfully')
      handleClose()
      navigate(`/tasks/${task.id}`)
    },
    onError: () => {
      toast.error('Failed to create task')
    },
  })

  const addFile = () => {
    const f = fileInput.trim()
    if (f && !relatedFiles.includes(f)) {
      setRelatedFiles((prev) => [...prev, f])
      setFileInput('')
    }
  }

  const removeFile = (f: string) => {
    setRelatedFiles((prev) => prev.filter((x) => x !== f))
  }

  const addCriterion = () => {
    const c = criterionInput.trim()
    if (c && !acceptanceCriteria.includes(c)) {
      setAcceptanceCriteria((prev) => [...prev, c])
      setCriterionInput('')
    }
  }

  const removeCriterion = (c: string) => {
    setAcceptanceCriteria((prev) => prev.filter((x) => x !== c))
  }

  return (
    <Drawer
      open={open}
      onClose={handleClose}
      title="New Task"
      subtitle="Describe the task for the agent to execute"
      width={620}
      footer={
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] text-text-muted">
            Press <kbd className="font-mono bg-bg border border-border rounded px-1">Esc</kbd> to close
          </p>
          <div className="flex items-center gap-3">
            <button className="btn btn-secondary" onClick={handleClose} type="button">
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => mutation.mutate(d))}
              disabled={mutation.isPending || hasNoRepos || hasNoProjectAgents}
            >
              {mutation.isPending ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
          {mutation.isError && (
            <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
              {apiErrorDetail(mutation.error, 'The task could not be created.')}
            </p>
          )}

          {/* Title */}
          <div className="form-group">
            <label className="form-label">Title *</label>
            <input
              className={cn('input', errors.title && 'input-error')}
              placeholder="e.g. Add pagination to user list"
              {...register('title')}
            />
            {errors.title && (
              <p className="form-error">{errors.title.message}</p>
            )}
          </div>

          {/* Task type */}
          <div className="form-group">
            <label className="form-label">Task Type</label>
            <RichSelect<TaskKind>
              options={[
                {
                  value: 'coding',
                  label: 'Coding',
                  description: 'Agent writes code, commits, and opens a PR/MR',
                },
                {
                  value: 'review',
                  label: 'Review',
                  description: 'Agent reviews an existing MR and posts inline + summary comments',
                },
                {
                  value: 'investigation',
                  label: 'Investigation',
                  description: 'Agent investigates and reports findings — no commits created',
                },
              ]}
              value={watch('kind') ?? DEFAULT_KIND}
              onChange={(v) => setValue('kind', v ?? DEFAULT_KIND, { shouldValidate: true })}
            />
          </div>

          {/* Instructions */}
          <div className="form-group">
            <label className="form-label">Instructions</label>
            <p className="text-[12px] text-text-muted -mt-1">
              Describe in detail what the agent should do. The more context you
              provide, the better the result.
            </p>
            <textarea
              className="textarea mt-1.5"
              rows={9}
              placeholder={`e.g. Add server-side pagination to the user list endpoint.\n\nThe API should accept \`page\` and \`limit\` query parameters (defaults: 1 and 20). Update the frontend UserList component to render page controls at the bottom. All existing tests must continue to pass.`}
              {...register('description')}
            />
          </div>

          {/* Project */}
          <div className="form-group">
            <label className="form-label">Project</label>
            {initialProjectSlug ? (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5 text-[13px]">
                <span className="text-text-primary font-medium">
                  {projects.find((p) => p.slug === initialProjectSlug)?.name ?? initialProjectSlug}
                </span>
                <span className="text-[11px] text-text-muted ml-auto">locked to project</span>
              </div>
            ) : (
              <select className="select" {...register('project_slug')}>
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Repository — shown only when a project is selected */}
          {selectedProjectSlug && (
            <div className="form-group">
              <label className="form-label">Repository</label>

              {hasNoRepos && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800">
                  <AlertTriangle size={14} className="mt-0.5 flex-shrink-0 text-amber-600" />
                  <span>
                    This project has no repositories. Add a repository from the
                    project settings before creating a task.
                  </span>
                </div>
              )}

              {hasOneRepo && (
                <div className="flex items-center gap-2 rounded-lg border border-border bg-bg px-3 py-2.5 text-[13px]">
                  <GitBranch size={13} className="text-text-muted flex-shrink-0" />
                  <span className="text-text-primary font-medium">
                    {projectRepos[0].name}
                  </span>
                  <span className="text-[11px] text-text-muted">
                    — auto-selected (only repository in this project)
                  </span>
                </div>
              )}

              {hasManyRepos && (
                <>
                  <select
                    className={cn('select', errors.repository_slug && 'input-error')}
                    {...register('repository_slug')}
                  >
                    <option value="">Select repository...</option>
                    {projectRepos.map((r) => (
                      <option key={r.id} value={r.slug}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  {errors.repository_slug && (
                    <p className="form-error">{errors.repository_slug.message}</p>
                  )}
                </>
              )}
            </div>
          )}

          {/* Agent picker */}
          <div className="form-group">
            <div className="flex items-center justify-between">
              <label className="form-label">Agent *</label>
              {selectedProjectSlug && (
                <span className="text-[11px] text-text-muted">
                  Showing agents assigned to this project
                </span>
              )}
            </div>

            {hasNoProjectAgents ? (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-[12px] text-amber-800">
                <AlertTriangle size={14} className="mt-0.5 flex-shrink-0 text-amber-600" />
                <span>
                  No agents are assigned to this project. Add an agent from the
                  project settings before creating a task.
                </span>
              </div>
            ) : hasOneProjectAgent ? (
              <div className="flex items-center gap-3 rounded-[8px] border border-accent bg-accent-light px-3 py-2.5">
                <AgentAvatar slug={availableAgents[0].slug} name={availableAgents[0].name} size="sm" className="flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium text-text-primary leading-tight">
                    {availableAgents[0].name}
                  </p>
                  {availableAgents[0].description && (
                    <p className="text-[11px] text-text-muted mt-0.5 leading-tight line-clamp-1">
                      {availableAgents[0].description}
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-text-muted flex-shrink-0 flex items-center gap-1">
                  <User size={10} />
                  auto-selected
                </span>
              </div>
            ) : availableAgents.length === 0 ? (
              <p className="text-[13px] text-text-muted">Loading agents...</p>
            ) : (
              <div className="space-y-1.5">
                {availableAgents.map((agent: Agent) => {
                  const selected = selectedAgentSlug === agent.slug
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => setValue('agent_slug', agent.slug, { shouldValidate: true })}
                      className={cn(
                        'w-full flex items-start gap-3 px-3 py-2.5 rounded-[8px] border text-left transition-colors',
                        selected
                          ? 'border-accent bg-accent-light'
                          : 'border-border hover:border-text-muted hover:bg-bg'
                      )}
                    >
                      <AgentAvatar slug={agent.slug} name={agent.name} size="sm" className="mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          'text-[13px] font-medium leading-tight',
                          selected ? 'text-text-primary' : 'text-text-secondary'
                        )}>
                          {agent.name}
                        </p>
                        {agent.description && (
                          <p className="text-[11px] text-text-muted mt-0.5 leading-tight line-clamp-1">
                            {agent.description}
                          </p>
                        )}
                        {agent.mcp_tools.length > 0 && (
                          <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                            {agent.mcp_tools.map((tool) => (
                              <span
                                key={tool}
                                className="text-[10px] px-1.5 py-0.5 bg-surface border border-border rounded-full text-text-muted"
                              >
                                {tool}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div
                        className={cn(
                          'w-4 h-4 rounded-full border-2 flex-shrink-0 mt-0.5 transition-colors',
                          selected
                            ? 'border-accent bg-accent'
                            : 'border-border-strong'
                        )}
                      />
                    </button>
                  )
                })}
              </div>
            )}

            {/* hidden input to register field value */}
            <input type="hidden" {...register('agent_slug')} />
            {errors.agent_slug && (
              <p className="form-error">{errors.agent_slug.message}</p>
            )}
          </div>

          {/* Advanced options */}
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex items-center gap-1.5 text-[12px] text-text-muted hover:text-text-secondary transition-colors"
          >
            {showAdvanced ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            Advanced options
          </button>

          {showAdvanced && (
            <div className="space-y-5 border-t border-border pt-5">
              {/* Run this task with another CLI or model than its agent's */}
              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label" htmlFor="task-cli">CLI</label>
                  <select id="task-cli" className="select" {...register('cli')}>
                    <option value="">As the agent{agentsCli}</option>
                    {CLI_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="task-model">Model</label>
                  <select id="task-model" className="select" {...register('model_endpoint_id')}>
                    <option value="">As the agent{agentsModel}</option>
                    {endpoints.map((endpoint) => (
                      <option key={endpoint.id} value={endpoint.id}>
                        {endpointLabel(endpoint)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="form-group">
                  <label className="form-label">Repo URL override</label>
                  <input
                    className="input"
                    placeholder="https://gitlab.com/org/repo"
                    {...register('repo_url')}
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Branch From</label>
                  <input
                    className="input"
                    placeholder="main"
                    {...register('branch_from')}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Related Files</label>
                <div className="flex gap-2">
                  <input
                    className="input flex-1"
                    placeholder="src/components/UserList.tsx"
                    value={fileInput}
                    onChange={(e) => setFileInput(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' && (e.preventDefault(), addFile())
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm px-3"
                    onClick={addFile}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                {relatedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {relatedFiles.map((f) => (
                      <span
                        key={f}
                        className="inline-flex items-center gap-1 text-[12px] bg-bg border border-border rounded px-2 py-0.5 font-mono"
                      >
                        {f}
                        <button
                          type="button"
                          onClick={() => removeFile(f)}
                          className="text-text-muted hover:text-text-primary"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="form-group">
                <label className="form-label">Acceptance Criteria</label>
                <div className="flex gap-2">
                  <input
                    className="input flex-1"
                    placeholder="e.g. All tests pass"
                    value={criterionInput}
                    onChange={(e) => setCriterionInput(e.target.value)}
                    onKeyDown={(e) =>
                      e.key === 'Enter' &&
                      (e.preventDefault(), addCriterion())
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm px-3"
                    onClick={addCriterion}
                  >
                    <Plus size={14} />
                  </button>
                </div>
                {acceptanceCriteria.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {acceptanceCriteria.map((c) => (
                      <span
                        key={c}
                        className="inline-flex items-center gap-1 text-[12px] bg-bg border border-border rounded px-2 py-0.5"
                      >
                        {c}
                        <button
                          type="button"
                          onClick={() => removeCriterion(c)}
                          className="text-text-muted hover:text-text-primary"
                        >
                          <X size={11} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
      </div>
    </Drawer>
  )
}
