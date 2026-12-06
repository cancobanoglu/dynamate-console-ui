import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Plus, Edit2, Bot } from 'lucide-react'
import { agentsApi, modelEndpointsApi } from '../../lib/api'
import { CLI_OPTIONS, NO_GATEWAY, cliOption, endpointLabel } from '../../domain/runSetup'
import { AgentAvatar } from '../../components/ui/AgentAvatar'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Drawer } from '../../components/ui/Drawer'
import { RichSelect } from '../../components/ui/RichSelect'
import { slugify, cn, relativeTime } from '../../lib/utils'
import type {
  Agent,
  AgentCli,
  AgentCreateRequest,
  AgentUpdateRequest,
  ClaudeModel,
  McpTool,
  ModelEndpoint,
} from '../../types'

const MCP_TOOLS: { value: McpTool; label: string; description: string }[] = [
  { value: 'gitlab',     label: 'GitLab',      description: 'MRs, issues, pipelines, repos' },
  { value: 'github',     label: 'GitHub',      description: 'PRs, issues, repos' },
  { value: 'filesystem', label: 'Filesystem',  description: 'Read/write workspace files' },
  { value: 'slack',      label: 'Slack',       description: 'Send messages, read channels' },
]

const CLAUDE_MODELS: { value: ClaudeModel; label: string; description: string }[] = [
  { value: 'claude-opus-4-5',           label: 'Opus 4.5',          description: 'Most capable — best for complex architecture and reasoning tasks' },
  { value: 'claude-sonnet-4-6',         label: 'Sonnet 4.6',        description: 'Balanced performance and speed (CLI default — current)' },
  { value: 'claude-sonnet-4-5',         label: 'Sonnet 4.5',        description: 'Previous Sonnet 4 release' },
  { value: 'claude-haiku-4-5',          label: 'Haiku 4.5',         description: 'Fastest and cheapest — good for simple or high-volume tasks' },
  { value: 'claude-opus-4',             label: 'Opus 4',            description: 'Previous generation Opus' },
  { value: 'claude-sonnet-4',           label: 'Sonnet 4',          description: 'Previous generation Sonnet' },
  { value: 'claude-3-5-sonnet-20241022',label: 'Claude 3.5 Sonnet', description: 'Claude 3.5 Sonnet (stable snapshot)' },
  { value: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku',  description: 'Claude 3.5 Haiku (stable snapshot)' },
  { value: 'claude-3-opus-20240229',    label: 'Claude 3 Opus',     description: 'Claude 3 Opus (stable snapshot)' },
]

const MODEL_SHORT: Record<ClaudeModel, string> = {
  'claude-opus-4-5':            'Opus 4.5',
  'claude-sonnet-4-6':          'Sonnet 4.6',
  'claude-sonnet-4-5':          'Sonnet 4.5',
  'claude-haiku-4-5':           'Haiku 4.5',
  'claude-opus-4':              'Opus 4',
  'claude-sonnet-4':            'Sonnet 4',
  'claude-3-5-sonnet-20241022': '3.5 Sonnet',
  'claude-3-5-haiku-20241022':  '3.5 Haiku',
  'claude-3-opus-20240229':     '3 Opus',
}

/** What an agent's card says about the model it works with. */
function modelLabel(agent: Agent, endpoints: ModelEndpoint[]): string {
  if (agent.model_endpoint_id) {
    const endpoint = endpoints.find((e) => e.id === agent.model_endpoint_id)
    return endpoint ? endpointLabel(endpoint) : 'model endpoint'
  }
  return agent.model ? MODEL_SHORT[agent.model] : 'default'
}

const schema = z.object({
  name: z.string().min(1, 'Name is required'),
  slug: z.string().min(1, 'Slug is required'),
  description: z.string().optional(),
  persona_md: z.string().min(1, 'Persona is required'),
  is_active: z.boolean(),
})

type FormValues = z.infer<typeof schema>

export function AgentsPage() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [editing, setEditing] = useState<Agent | null>(null)
  const [selectedTools, setSelectedTools] = useState<McpTool[]>([])
  const [selectedModel, setSelectedModel] = useState<ClaudeModel | null>(null)
  const [selectedCli, setSelectedCli] = useState<AgentCli>('claude_code')
  const [selectedEndpointId, setSelectedEndpointId] = useState<string | null>(null)
  const [saveRefused, setSaveRefused] = useState(false)
  const [maxTurns, setMaxTurns] = useState('')
  const [timeoutSeconds, setTimeoutSeconds] = useState('')
  const [baselineMinutes, setBaselineMinutes] = useState('')
  const queryClient = useQueryClient()

  const { data: agentsData, isLoading } = useQuery({
    queryKey: ['agents'],
    queryFn: () => agentsApi.list(),
  })
  const agentList = agentsData?.items ?? []

  const { data: endpointsData } = useQuery({
    queryKey: ['model-endpoints'],
    queryFn: () => modelEndpointsApi.list(),
  })
  const endpoints = endpointsData?.items ?? []
  const selectedEndpoint = endpoints.find((e) => e.id === selectedEndpointId) ?? null
  const cli = cliOption(selectedCli)
  const endpointMissing = cli.needsEndpoint && !selectedEndpointId

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { is_active: true, persona_md: '' },
  })

  const openCreate = () => {
    setEditing(null)
    setSelectedTools([])
    setSelectedModel(null)
    setSelectedCli('claude_code')
    setSelectedEndpointId(null)
    setSaveRefused(false)
    setMaxTurns('')
    setTimeoutSeconds('')
    setBaselineMinutes('')
    reset({ is_active: true, persona_md: '' })
    setDrawerOpen(true)
  }

  const openEdit = (agent: Agent) => {
    setEditing(agent)
    setSelectedTools(agent.mcp_tools)
    setSelectedModel(agent.model)
    setSelectedCli(cliOption(agent.cli).value)
    setSelectedEndpointId(agent.model_endpoint_id)
    setSaveRefused(false)
    setMaxTurns(agent.max_turns != null ? String(agent.max_turns) : '')
    setTimeoutSeconds(agent.timeout_seconds != null ? String(agent.timeout_seconds) : '')
    setBaselineMinutes(
      agent.manual_baseline_minutes != null ? String(agent.manual_baseline_minutes) : ''
    )
    reset({
      name: agent.name,
      slug: agent.slug,
      description: agent.description ?? '',
      persona_md: agent.persona_md,
      is_active: agent.is_active,
    })
    setDrawerOpen(true)
  }

  const mutation = useMutation({
    mutationFn: (data: FormValues) => {
      const model = selectedModel
      const max_turns = maxTurns ? parseInt(maxTurns, 10) : null
      const timeout_s = timeoutSeconds ? parseInt(timeoutSeconds, 10) : null
      const baseline = baselineMinutes ? parseInt(baselineMinutes, 10) : null

      if (editing) {
        const payload: AgentUpdateRequest = {
          name: data.name,
          description: data.description || undefined,
          persona_md: data.persona_md,
          mcp_tools: selectedTools,
          cli: selectedCli,
          model,
          model_endpoint_id: selectedEndpointId,
          max_turns,
          timeout_seconds: timeout_s,
          manual_baseline_minutes: baseline,
          is_active: data.is_active,
        }
        return agentsApi.update(editing.id, payload)
      }
      const payload: AgentCreateRequest = {
        name: data.name,
        slug: data.slug,
        description: data.description || undefined,
        persona_md: data.persona_md,
        mcp_tools: selectedTools,
        cli: selectedCli,
        model,
        model_endpoint_id: selectedEndpointId,
        max_turns,
        timeout_seconds: timeout_s,
        manual_baseline_minutes: baseline,
        is_active: data.is_active,
      }
      return agentsApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['agents'] })
      toast.success(editing ? 'Agent updated' : 'Agent created')
      setDrawerOpen(false)
    },
    onError: () => toast.error('Failed to save agent'),
  })

  /** An agent on a CLI that needs a model endpoint is not sent to the server without one. */
  const save = (data: FormValues) => {
    if (endpointMissing) {
      setSaveRefused(true)
      return
    }
    mutation.mutate(data)
  }

  const toggleTool = (tool: McpTool) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    )
  }

  return (
    <div>
      <PageHeader
        title="Agents"
        subtitle="Configure AI coding agents and their capabilities"
        actions={
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={15} />
            New Agent
          </button>
        }
      />

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">
          Loading agents...
        </div>
      ) : agentList.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Bot}
            title="No agents configured"
            description="Create an agent to start running tasks"
            action={{ label: '+ New Agent', onClick: openCreate }}
          />
        </div>
      ) : (
        <div className="space-y-3">
          {agentList.map((agent) => (
            <div
              key={agent.id}
              className="card group overflow-hidden p-0 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start gap-4 px-5 py-4">
                <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] border border-border bg-bg">
                  <AgentAvatar slug={agent.slug} name={agent.name} size="md" />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex items-center gap-2 flex-wrap">
                    <p className="text-[15px] font-semibold text-text-primary">
                      {agent.name}
                    </p>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        agent.is_active
                          ? 'border border-green-200 bg-green-50 text-green-700'
                          : 'border border-gray-200 bg-gray-100 text-gray-500'
                      )}
                    >
                      {agent.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <p className="mb-2 text-[12px] font-mono text-text-muted">
                    {agent.slug}
                  </p>

                  {agent.description ? (
                    <p className="mb-3 line-clamp-2 text-[13px] text-text-secondary">
                      {agent.description}
                    </p>
                  ) : (
                    <p className="mb-3 text-[13px] italic text-text-muted">
                      No description provided.
                    </p>
                  )}

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
                      {cliOption(agent.cli).label}
                    </span>
                    <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-mono text-text-muted">
                      {modelLabel(agent, endpoints)}
                    </span>
                    {agent.max_turns != null && (
                      <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
                        {agent.max_turns} turns
                      </span>
                    )}
                    {agent.timeout_seconds != null && (
                      <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
                        {agent.timeout_seconds}s timeout
                      </span>
                    )}
                    {agent.mcp_tools.length === 0 && (
                      <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-text-muted">
                        No tools
                      </span>
                    )}
                    {agent.mcp_tools.map((tool) => (
                      <span
                        key={tool}
                        className="rounded-full border border-accent/15 bg-accent-light px-2 py-0.5 text-[11px] text-accent"
                      >
                        {tool}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  className="btn btn-secondary btn-sm flex-shrink-0 self-start"
                  onClick={() => openEdit(agent)}
                >
                  <Edit2 size={13} />
                  Edit
                </button>
              </div>

              <div className="flex items-center justify-between border-t border-border bg-bg/60 px-5 py-2.5">
                <p className="text-[11px] text-text-muted">
                  {agent.created_at ? `Created ${relativeTime(agent.created_at)}` : 'Recently added'}
                </p>
                <p className="text-[11px] text-text-secondary">
                  {agent.mcp_tools.length} tool{agent.mcp_tools.length === 1 ? '' : 's'}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? 'Edit Agent' : 'New Agent'}
        subtitle={editing ? editing.slug : undefined}
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setDrawerOpen(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) => save(d as FormValues))}
              disabled={mutation.isPending}
            >
              {mutation.isPending
                ? 'Saving...'
                : editing
                ? 'Save Changes'
                : 'Create Agent'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Name */}
          <div className="form-group">
            <label className="form-label">Name *</label>
            <input
              className={`input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g. Python Developer"
              {...register('name', {
                onChange: (e) => {
                  if (!editing) {
                    setValue('slug', slugify(e.target.value))
                  }
                },
              })}
            />
            {errors.name && (
              <p className="form-error">{errors.name.message}</p>
            )}
          </div>

          {/* Slug */}
          <div className="form-group">
            <label className="form-label">Slug *</label>
            <input
              className={`input font-mono text-[13px] ${errors.slug ? 'input-error' : ''} ${editing ? 'bg-bg text-text-muted cursor-not-allowed' : ''}`}
              readOnly={!!editing}
              {...register('slug')}
            />
            {errors.slug && (
              <p className="form-error">{errors.slug.message}</p>
            )}
            {editing && (
              <p className="text-[11px] text-text-muted">
                Slug cannot be changed after creation
              </p>
            )}
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Brief description of this agent's purpose..."
              {...register('description')}
            />
          </div>

          {/* Persona */}
          <div className="form-group">
            <label className="form-label">Persona (CLAUDE.md) *</label>
            <p className="text-[11px] text-text-muted mb-1">
              System prompt that defines agent behavior and expertise
            </p>
            <textarea
              className={`textarea textarea-mono ${errors.persona_md ? 'input-error' : ''}`}
              rows={12}
              placeholder="You are an expert Python developer..."
              {...register('persona_md')}
            />
            {errors.persona_md && (
              <p className="form-error">{errors.persona_md.message}</p>
            )}
          </div>

          {/* CLI */}
          <div className="form-group">
            <label className="form-label">CLI</label>
            <RichSelect<AgentCli>
              options={CLI_OPTIONS}
              value={selectedCli}
              onChange={(chosen) => setSelectedCli(chosen ?? 'claude_code')}
            />
            <p className="text-[11px] text-text-muted">
              The coding-agent program that does this agent's work
            </p>
          </div>

          {/* Model endpoint */}
          <div className="form-group">
            <label className="form-label">Model endpoint</label>
            <RichSelect
              options={endpoints.map((endpoint) => ({
                value: endpoint.id,
                label: endpoint.name,
                description: `${endpoint.model_name} at ${endpoint.base_url}`,
              }))}
              value={selectedEndpointId}
              onChange={setSelectedEndpointId}
              nullable={!cli.needsEndpoint}
              nullLabel={NO_GATEWAY}
              placeholder={cli.needsEndpoint ? 'Choose a model endpoint' : NO_GATEWAY}
              error={saveRefused && endpointMissing}
            />
            {saveRefused && endpointMissing ? (
              <p className="form-error" role="alert">
                {cli.label} works only with a model endpoint.
              </p>
            ) : (
              <p className="text-[11px] text-text-muted">
                A model behind your gateway, defined on the Models page
              </p>
            )}
          </div>

          {/* Model */}
          <div className={cli.needsEndpoint && !selectedEndpoint ? 'hidden' : 'form-group'}>
            <label className="form-label">Model</label>
            {selectedEndpoint ? (
              <p className="text-[13px] text-text-secondary">
                The endpoint's own model is used: {selectedEndpoint.model_name}
              </p>
            ) : cli.needsEndpoint ? null : (
              <>
                <RichSelect<ClaudeModel>
                  options={CLAUDE_MODELS}
                  value={selectedModel}
                  onChange={setSelectedModel}
                  nullable
                  nullLabel="CLI default (claude-sonnet-4-6)"
                  placeholder="Use CLI default"
                />
                <p className="text-[11px] text-text-muted">
                  Leave as default unless this agent needs a specific model
                </p>
              </>
            )}
          </div>

          {/* Max Turns & Timeout */}
          <div className="grid grid-cols-2 gap-3">
            <div className="form-group">
              <label className="form-label">Max Turns</label>
              <input
                type="number"
                min={1}
                className="input"
                placeholder="Default (40)"
                value={maxTurns}
                onChange={(e) => setMaxTurns(e.target.value)}
              />
              <p className="text-[11px] text-text-muted">
                {cli.limitsTurns
                  ? 'Empty = global AGENT_MAX_TURNS'
                  : `${cli.label} cannot limit turns; the timeout is its only limit`}
              </p>
            </div>
            <div className="form-group">
              <label className="form-label">Timeout (s)</label>
              <input
                type="number"
                min={1}
                className="input"
                placeholder="Default (1800)"
                value={timeoutSeconds}
                onChange={(e) => setTimeoutSeconds(e.target.value)}
              />
              <p className="text-[11px] text-text-muted">
                Empty = global AGENT_TIMEOUT_SECONDS
              </p>
            </div>
          </div>

          {/* Recorded per agent, not shown anywhere yet: the saved-time figure it
              feeds is switched off. Kept settable because the column existed for
              months with no way to write it. */}
          <div className="form-group">
            <label className="form-label">Manual baseline (minutes)</label>
            <input
              type="number"
              min={1}
              className="input"
              placeholder="How long does this take a person?"
              value={baselineMinutes}
              onChange={(e) => setBaselineMinutes(e.target.value)}
            />
            <p className="text-[11px] text-text-muted">
              How long this agent's work takes a person to do by hand. Recorded for reporting;
              nothing in the console shows a figure derived from it right now.
            </p>
          </div>

          {/* MCP Tools */}
          <div className="form-group">
            <label className="form-label">MCP Tools</label>
            <div className="grid grid-cols-2 gap-2 mt-1">
              {MCP_TOOLS.map((tool) => (
                <label
                  key={tool.value}
                  className={cn(
                    'flex items-start gap-2.5 px-3 py-2.5 rounded-[6px] border cursor-pointer transition-colors',
                    selectedTools.includes(tool.value)
                      ? 'border-accent bg-accent-light'
                      : 'border-border hover:border-text-muted'
                  )}
                >
                  <input
                    type="checkbox"
                    className="w-3.5 h-3.5 accent-accent mt-0.5 flex-shrink-0"
                    checked={selectedTools.includes(tool.value)}
                    onChange={() => toggleTool(tool.value)}
                  />
                  <span className="flex flex-col min-w-0">
                    <span className={cn(
                      'text-[13px] font-medium leading-tight',
                      selectedTools.includes(tool.value) ? 'text-text-primary' : 'text-text-secondary'
                    )}>
                      {tool.label}
                    </span>
                    <span className="text-[11px] text-text-muted mt-0.5 leading-tight">
                      {tool.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
            {cli.getsMcpTools ? null : (
              <p className="text-[11px] text-text-muted">
                {`${cli.label} gets the platform's own tools only; the tools chosen here are not passed on to it yet`}
              </p>
            )}
          </div>

          {/* Active */}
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
        </div>
      </Drawer>
    </div>
  )
}
