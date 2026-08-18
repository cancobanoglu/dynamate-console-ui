import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Plus, Edit2, Trash2, Zap, X } from 'lucide-react'
import { rulesApi, agentsApi, projectsApi, connectionsApi } from '../../lib/api'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Modal } from '../../components/ui/Modal'
import { ToggleSwitch } from '../../components/ui/ToggleSwitch'
import type { RuleCreateRequest, RuleUpdateRequest, SlackMentionTriggerFilter } from '../../types'
import { cn } from '../../lib/utils'

const TRIGGER_TYPES = [
  { value: 'slack_mention', label: 'Slack Mention' },
  { value: 'gitlab_push', label: 'GitLab Push' },
  { value: 'schedule', label: 'Schedule' },
]

// ---------------------------------------------------------------------------
// Tag-style multi-value input (chips)
// ---------------------------------------------------------------------------

function ChipInput({
  label,
  placeholder,
  values,
  onChange,
}: {
  label: string
  placeholder: string
  values: string[]
  onChange: (v: string[]) => void
}) {
  const [input, setInput] = useState('')

  const add = () => {
    const val = input.trim()
    if (val && !values.includes(val)) onChange([...values, val])
    setInput('')
  }

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className="flex flex-wrap gap-1 mb-1 min-h-[28px]">
        {values.map((v) => (
          <span
            key={v}
            className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-accent-light border border-accent/20 text-accent font-medium"
          >
            {v}
            <button
              type="button"
              onClick={() => onChange(values.filter((x) => x !== v))}
              className="hover:opacity-70"
            >
              <X size={10} />
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          className="input flex-1"
          placeholder={placeholder}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
        />
        <button type="button" className="btn btn-secondary btn-sm" onClick={add}>
          + Add
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Slack mention rule trigger summary
// ---------------------------------------------------------------------------

function RuleTriggerSummary({ rule }: { rule: { trigger_type: string; trigger_filter: Record<string, unknown> } }) {
  if (rule.trigger_type !== 'slack_mention') {
    return (
      <span className="text-[12px] px-2 py-0.5 bg-bg border border-border rounded-full text-text-secondary font-mono">
        {rule.trigger_type}
      </span>
    )
  }

  const f = rule.trigger_filter ?? {}
  const parts: string[] = []

  const channelIds = f.channel_ids as string[] | undefined
  const keywordsAny = f.keywords_any as string[] | undefined
  const regex = f.regex as string | undefined

  if (channelIds?.length) parts.push(`${channelIds.length} channel${channelIds.length > 1 ? 's' : ''}`)
  else parts.push('all channels')

  if (keywordsAny?.length) {
    parts.push(`"${keywordsAny.slice(0, 2).join('" or "')}"${keywordsAny.length > 2 ? '…' : ''}`)
  }

  if (regex) parts.push(`regex: ${regex}`)

  return (
    <div>
      <span className="text-[12px] px-2 py-0.5 bg-[#4A154B]/10 border border-[#4A154B]/20 rounded-full text-[#4A154B] font-medium">
        💬 slack_mention
      </span>
      <p className="text-[11px] text-text-muted mt-0.5">{parts.join(' · ')}</p>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------

export function RulesPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [triggerType, setTriggerType] = useState<string>('slack_mention')

  // Slack-specific form state
  const [channelIds, setChannelIds] = useState<string[]>([])
  const [keywordsAny, setKeywordsAny] = useState<string[]>([])
  const [keywordsAll, setKeywordsAll] = useState<string[]>([])

  const queryClient = useQueryClient()

  const { data: rulesData, isLoading } = useQuery({
    queryKey: ['rules'],
    queryFn: () => rulesApi.list(),
  })
  const rules = rulesData?.items ?? []

  const { data: agentsData } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.list(),
  })
  const agents = agentsData?.items ?? []

  const { data: projectsData } = useQuery({
    queryKey: ['projects'],
    queryFn: () => projectsApi.list(),
    enabled: modalOpen,
  })
  const projects = projectsData?.items ?? []

  const { data: connectionsData } = useQuery({
    queryKey: ['connections', { provider: 'slack' }],
    queryFn: () => connectionsApi.list({ provider: 'slack' }),
    enabled: modalOpen && triggerType === 'slack_mention',
  })
  const slackConnections = connectionsData?.items ?? []

  const { register, handleSubmit, reset, watch } = useForm<Record<string, unknown>>()
  const watchedProjectSlug = watch('project_slug') as string | undefined

  const { data: reposData } = useQuery({
    queryKey: ['repositories', watchedProjectSlug],
    queryFn: async () => {
      const projectMatch = projects.find((p) => p.slug === watchedProjectSlug)
      if (!projectMatch) return { items: [] }
      const { repositoriesApi } = await import('../../lib/api')
      return repositoriesApi.listByProject(projectMatch.id)
    },
    enabled: !!watchedProjectSlug && projects.length > 0,
  })
  const repos = reposData?.items ?? []

  function buildTriggerFilter(data: Record<string, unknown>): Record<string, unknown> {
    if (triggerType !== 'slack_mention') {
      const raw = data.trigger_filter as string | undefined
      if (raw) {
        try { return JSON.parse(raw) } catch { return {} }
      }
      return {}
    }

    const filter: Record<string, unknown> = {}
    if (channelIds.length) filter.channel_ids = channelIds
    if (keywordsAny.length) filter.keywords_any = keywordsAny
    if (keywordsAll.length) filter.keywords_all = keywordsAll
    const regex = (data.regex as string)?.trim()
    if (regex) filter.regex = regex
    const projectSlug = data.project_slug as string | undefined
    if (projectSlug) filter.project_slug = projectSlug
    const repoSlug = data.repository_slug as string | undefined
    if (repoSlug) filter.repository_slug = repoSlug
    const agentSlug = data.agent_slug as string | undefined
    if (agentSlug) filter.agent_slug = agentSlug
    filter.default_kind = (data.default_kind as string) ?? 'coding'
    const branchFrom = (data.branch_from as string)?.trim()
    if (branchFrom) filter.branch_from = branchFrom
    const titleTemplate = (data.task_title_template as string)?.trim()
    if (titleTemplate) filter.task_title_template = titleTemplate
    const descTemplate = (data.task_description_template as string)?.trim()
    if (descTemplate) filter.task_description_template = descTemplate
    return filter
  }

  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      const triggerFilter = buildTriggerFilter(data)
      if (editingId) {
        const payload: RuleUpdateRequest = {
          name: data.name as string,
          trigger_type: triggerType,
          trigger_filter: triggerFilter,
          agent_id: (data.agent_id as string) || null,
          task_template: (data.task_template as string) || null,
          priority: data.priority as number,
          is_active: data.is_active as boolean,
        }
        return rulesApi.update(editingId, payload)
      }
      const payload: RuleCreateRequest = {
        name: data.name as string,
        trigger_type: triggerType,
        trigger_filter: triggerFilter,
        agent_id: (data.agent_id as string) || null,
        task_template: (data.task_template as string) || null,
        priority: data.priority as number,
        is_active: (data.is_active as boolean) ?? true,
      }
      return rulesApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      toast.success(editingId ? 'Rule updated' : 'Rule created')
      closeModal()
    },
    onError: () => toast.error('Failed to save rule'),
  })

  const deleteMutation = useMutation({
    mutationFn: rulesApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
      toast.success('Rule deleted')
    },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      rulesApi.update(id, { is_active }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] })
    },
  })

  const getAgentName = (agentId: string | null | undefined) => {
    if (!agentId) return '—'
    const agent = agents.find((a) => a.id === agentId)
    return agent?.name ?? agentId
  }

  function openAdd() {
    setEditingId(null)
    setTriggerType('slack_mention')
    setChannelIds([])
    setKeywordsAny([])
    setKeywordsAll([])
    reset({ priority: 5, is_active: true, default_kind: 'coding', branch_from: 'main' })
    setModalOpen(true)
  }

  function openEdit(rule: { id: string; name: string; trigger_type: string; trigger_filter: Record<string, unknown>; agent_id?: string | null; task_template?: string | null; priority: number; is_active: boolean }) {
    setEditingId(rule.id)
    setTriggerType(rule.trigger_type)

    const f = (rule.trigger_filter ?? {}) as SlackMentionTriggerFilter
    setChannelIds((f.channel_ids as string[]) ?? [])
    setKeywordsAny((f.keywords_any as string[]) ?? [])
    setKeywordsAll((f.keywords_all as string[]) ?? [])

    reset({
      name: rule.name,
      agent_id: rule.agent_id ?? '',
      priority: rule.priority,
      task_template: rule.task_template ?? '',
      is_active: rule.is_active,
      // Slack fields
      regex: (f.regex as string) ?? '',
      project_slug: (f.project_slug as string) ?? '',
      repository_slug: (f.repository_slug as string) ?? '',
      agent_slug: (f.agent_slug as string) ?? '',
      default_kind: (f.default_kind as string) ?? 'coding',
      branch_from: (f.branch_from as string) ?? 'main',
      task_title_template: (f.task_title_template as string) ?? '',
      task_description_template: (f.task_description_template as string) ?? '',
      // Raw JSON for non-slack
      trigger_filter: rule.trigger_type !== 'slack_mention'
        ? JSON.stringify(rule.trigger_filter, null, 2)
        : '',
    })
    setModalOpen(true)
  }

  function closeModal() {
    setModalOpen(false)
    reset()
    setChannelIds([])
    setKeywordsAny([])
    setKeywordsAll([])
  }

  return (
    <div>
      <PageHeader
        title="Automation Rules"
        subtitle="Configure trigger-based task automation"
        actions={
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={15} />
            New Rule
          </button>
        }
      />

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">
          Loading rules...
        </div>
      ) : rules.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Zap}
            title="No automation rules"
            description="Automation rules will trigger tasks based on events like Slack mentions, Git pushes, or schedules"
            action={{ label: '+ New Rule', onClick: openAdd }}
          />
        </div>
      ) : (
        <div className="card p-0">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Trigger</th>
                <th>Agent</th>
                <th>Priority</th>
                <th>Active</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.id} className="hover:bg-surface-muted">
                  <td className="text-[13px] font-medium text-text-primary">
                    {rule.name}
                  </td>
                  <td>
                    <RuleTriggerSummary rule={rule} />
                  </td>
                  <td className="text-[13px] text-text-secondary">
                    {getAgentName(rule.agent_id)}
                  </td>
                  <td className="text-[13px] text-text-secondary">{rule.priority}</td>
                  <td>
                    <ToggleSwitch
                      checked={rule.is_active}
                      onChange={() =>
                        toggleMutation.mutate({
                          id: rule.id,
                          is_active: !rule.is_active,
                        })
                      }
                      size="sm"
                    />
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEdit(rule)}
                      >
                        <Edit2 size={13} />
                        Edit
                      </button>
                      <button
                        className="btn btn-secondary btn-sm text-red-600"
                        onClick={() => {
                          if (confirm('Delete this rule?'))
                            deleteMutation.mutate(rule.id)
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingId ? 'Edit Rule' : 'New Rule'}
        size="lg"
        footer={
          <>
            <button className="btn btn-secondary" onClick={closeModal}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => mutation.mutate(d as Record<string, unknown>))}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Saving...' : 'Save Rule'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Name + Trigger Type */}
          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label">Name *</label>
              <input
                className="input"
                placeholder="e.g. Route bug reports"
                {...register('name', { required: true })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Trigger Type</label>
              <select
                className="select"
                value={triggerType}
                onChange={(e) => setTriggerType(e.target.value)}
              >
                {TRIGGER_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Slack-specific fields */}
          {triggerType === 'slack_mention' && (
            <>
              <div className="rounded-[10px] border border-[#4A154B]/15 bg-[#4A154B]/5 p-4 space-y-4">
                <p className="text-[12px] font-semibold text-[#4A154B] uppercase tracking-wide">
                  💬 Channel Filter
                </p>

                {slackConnections.length === 0 ? (
                  <p className="text-[12px] text-text-muted">
                    No Slack connections found. Add a Slack connection first to use channel filtering.
                  </p>
                ) : (
                  <ChipInput
                    label="Channel IDs (leave empty = all channels)"
                    placeholder="C0123ABC"
                    values={channelIds}
                    onChange={setChannelIds}
                  />
                )}
              </div>

              <div className="rounded-[10px] border border-border bg-bg/60 p-4 space-y-4">
                <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wide">
                  Text Filter
                </p>

                <ChipInput
                  label="Keywords (any must match)"
                  placeholder="bug, crash, error"
                  values={keywordsAny}
                  onChange={setKeywordsAny}
                />

                <ChipInput
                  label="Keywords (all must match)"
                  placeholder="critical, production"
                  values={keywordsAll}
                  onChange={setKeywordsAll}
                />

                <div className="form-group">
                  <label className="form-label">Regex (advanced)</label>
                  <input
                    className="input font-mono text-[12px]"
                    placeholder="^fix:"
                    {...register('regex')}
                  />
                </div>
              </div>

              <div className="rounded-[10px] border border-border bg-bg/60 p-4 space-y-4">
                <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wide">
                  Routing
                </p>

                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Project</label>
                    <select className="select" {...register('project_slug')}>
                      <option value="">Any project</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.slug}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Repository</label>
                    <select className="select" {...register('repository_slug')} disabled={!watchedProjectSlug}>
                      <option value="">Any repository</option>
                      {repos.map((r) => (
                        <option key={r.id} value={r.slug}>{r.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Agent</label>
                    <select className="select" {...register('agent_slug')}>
                      <option value="">Any agent</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.slug}>{a.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Task Kind</label>
                    <select className="select" {...register('default_kind')}>
                      <option value="coding">Coding</option>
                      <option value="review">Review</option>
                      <option value="investigation">Investigation</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Base Branch</label>
                  <input className="input" placeholder="main" {...register('branch_from')} />
                </div>
              </div>

              <div className="rounded-[10px] border border-border bg-bg/60 p-4 space-y-4">
                <p className="text-[12px] font-semibold text-text-secondary uppercase tracking-wide">
                  Task Template
                </p>
                <div className="form-group">
                  <label className="form-label">Title Template</label>
                  <input
                    className="input"
                    placeholder="{text}"
                    {...register('task_title_template')}
                  />
                  <p className="text-[11px] text-text-muted mt-1">Use {'{text}'} for the cleaned message text.</p>
                </div>
                <div className="form-group">
                  <label className="form-label">Description Template</label>
                  <textarea
                    className="textarea"
                    rows={2}
                    placeholder="Slack mention from {text}"
                    {...register('task_description_template')}
                  />
                </div>
              </div>
            </>
          )}

          {/* Non-slack: raw JSON filter */}
          {triggerType !== 'slack_mention' && (
            <div className="form-group">
              <label className="form-label">Trigger Filter (JSON)</label>
              <textarea
                className="textarea textarea-mono"
                rows={4}
                placeholder='{"branch": "main", "changed_files": ["*.py"]}'
                {...register('trigger_filter')}
              />
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Task Template</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Describe the task to create when this rule fires..."
              {...register('task_template')}
            />
          </div>

          <div className="grid grid-cols-3 gap-4">
            {triggerType !== 'slack_mention' && (
              <div className="form-group">
                <label className="form-label">Agent</label>
                <select className="select" {...register('agent_id')}>
                  <option value="">Select agent...</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Priority</label>
              <input
                type="number"
                className="input"
                defaultValue={5}
                {...register('priority', { valueAsNumber: true })}
              />
            </div>
            <div className={cn('form-group flex items-end', triggerType !== 'slack_mention' ? '' : 'col-span-2')}>
              <label className="flex items-center gap-2 cursor-pointer mb-1">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-accent"
                  {...register('is_active')}
                  defaultChecked
                />
                <span className="text-[13px] text-text-primary">Active</span>
              </label>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  )
}
