import { useState, useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { X, Plus, ChevronDown, ChevronUp } from 'lucide-react'
import { tasksApi, agentsApi, projectsApi } from '../../lib/api'
import { AgentAvatar } from '../../components/ui/AgentAvatar'
import { cn } from '../../lib/utils'
import type { Agent } from '../../types'

const schema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  agent_slug: z.string().min(1, 'Agent is required'),
  project_slug: z.string().optional(),
  repo_url: z.string().optional(),
  branch_from: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

interface NewTaskModalProps {
  open: boolean
  onClose: () => void
}

export function NewTaskModal({ open, onClose }: NewTaskModalProps) {
  const [relatedFiles, setRelatedFiles] = useState<string[]>([])
  const [acceptanceCriteria, setAcceptanceCriteria] = useState<string[]>([])
  const [fileInput, setFileInput] = useState('')
  const [criterionInput, setCriterionInput] = useState('')
  const [showAdvanced, setShowAdvanced] = useState(false)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  useEffect(() => {
    if (!open) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handler)
    return () => document.removeEventListener('keydown', handler)
  }, [open, onClose])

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

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { branch_from: 'main' },
  })

  const selectedProjectSlug = watch('project_slug')
  const selectedAgentSlug = watch('agent_slug')
  const selectedProject = projects.find((p) => p.slug === selectedProjectSlug)
  if (selectedProject?.repo_url && !watch('repo_url')) {
    setValue('repo_url', selectedProject.repo_url)
  }

  const mutation = useMutation({
    mutationFn: (data: FormValues) =>
      tasksApi.create({
        title: data.title,
        description: data.description || undefined,
        agent_slug: data.agent_slug || undefined,
        project_slug: data.project_slug || undefined,
        repo_url: data.repo_url || undefined,
        branch_from: data.branch_from || undefined,
        context: {
          related_files: relatedFiles.length > 0 ? relatedFiles : undefined,
          acceptance_criteria:
            acceptanceCriteria.length > 0 ? acceptanceCriteria : undefined,
        },
      }),
    onSuccess: (task) => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] })
      toast.success('Task created successfully')
      reset()
      setRelatedFiles([])
      setAcceptanceCriteria([])
      setShowAdvanced(false)
      onClose()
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
    <div
      className={cn(
        'fixed inset-0 z-50',
        open ? 'pointer-events-auto' : 'pointer-events-none'
      )}
    >
      <div
        className={cn(
          'absolute inset-0 bg-black/25 transition-opacity duration-200',
          open ? 'opacity-100' : 'opacity-0'
        )}
        onClick={onClose}
      />
      <div
        className={cn(
          'absolute right-0 top-0 h-full w-[520px] bg-white border-l border-[#E8E6E0] flex flex-col shadow-2xl',
          'transform transition-transform duration-300 ease-out',
          open ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        <div className="flex items-start justify-between px-6 py-4 border-b border-[#E8E6E0] flex-shrink-0">
          <div>
            <h2 className="text-[16px] font-medium text-text-primary">New Task</h2>
            <p className="text-[12px] text-text-muted mt-0.5">
              Describe the task for the agent to execute
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-text-primary transition-colors mt-0.5"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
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

          {/* Agent picker */}
          <div className="form-group">
            <label className="form-label">Agent *</label>
            {agents.length === 0 ? (
              <p className="text-[13px] text-text-muted">Loading agents...</p>
            ) : (
              <div className="space-y-1.5">
                {agents.map((agent: Agent) => {
                  const selected = selectedAgentSlug === agent.slug
                  return (
                    <button
                      key={agent.id}
                      type="button"
                      onClick={() => setValue('agent_slug', agent.slug, { shouldValidate: true })}
                      className={cn(
                        'w-full flex items-start gap-3 px-3 py-2.5 rounded-[8px] border text-left transition-colors',
                        selected
                          ? 'border-[#0F0F0E] bg-[#F8F7F4]'
                          : 'border-[#E8E6E0] hover:border-[#A8A7A1] hover:bg-[#FAFAF8]'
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
                                className="text-[10px] px-1.5 py-0.5 bg-white border border-[#E8E6E0] rounded-full text-text-muted"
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
                            ? 'border-[#0F0F0E] bg-[#0F0F0E]'
                            : 'border-[#D4D3CE]'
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

          {/* Project */}
          <div className="form-group">
            <label className="form-label">Project</label>
            <select className="select" {...register('project_slug')}>
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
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
            <div className="space-y-5 border-t border-[#E8E6E0] pt-5">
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
                        className="inline-flex items-center gap-1 text-[12px] bg-[#F8F7F4] border border-[#E8E6E0] rounded px-2 py-0.5 font-mono"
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
                        className="inline-flex items-center gap-1 text-[12px] bg-[#F8F7F4] border border-[#E8E6E0] rounded px-2 py-0.5"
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

        <div className="px-6 py-4 border-t border-[#E8E6E0] flex items-center justify-between flex-shrink-0">
          <p className="text-[11px] text-text-muted">
            Press <kbd className="font-mono bg-[#F8F7F4] border border-[#E8E6E0] rounded px-1">Esc</kbd> to close
          </p>
          <div className="flex items-center gap-3">
            <button className="btn btn-secondary" onClick={onClose} type="button">
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => mutation.mutate(d as FormValues))}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
