import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useForm } from 'react-hook-form'
import {
  Plus,
  Key,
  CheckCircle2,
  XCircle,
  Star,
  Edit2,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Info,
} from 'lucide-react'
import axios from 'axios'
import { connectionsApi } from '../../lib/api'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Modal } from '../../components/ui/Modal'
import { CredentialInput } from '../../components/ui/CredentialInput'
import type {
  Connection,
  ConnectionProvider,
  ConnectionCreateRequest,
  ConnectionUpdateRequest,
  ConnectionTestResult,
  ConnectionIdentity,
} from '../../types'
import { cn } from '../../lib/utils'

const PROVIDER_CATEGORIES: Record<ConnectionProvider, string> = {
  gitlab: 'git',
  github: 'git',
  bitbucket: 'git',
  azure_devops: 'git',
  slack: 'notification',
  discord: 'notification',
  jira: 'issue_tracker',
  linear: 'issue_tracker',
}

const CATEGORY_LABELS: Record<string, string> = {
  git: 'Git',
  notification: 'Notification',
  issue_tracker: 'Issue Tracker',
}

const PROVIDERS: { id: ConnectionProvider; label: string; icon: string }[] = [
  { id: 'gitlab', label: 'GitLab', icon: '🦊' },
  { id: 'github', label: 'GitHub', icon: '🐙' },
  { id: 'bitbucket', label: 'Bitbucket', icon: '🪣' },
  { id: 'azure_devops', label: 'Azure DevOps', icon: '🔷' },
  { id: 'slack', label: 'Slack', icon: '💬' },
  { id: 'discord', label: 'Discord', icon: '🎮' },
  { id: 'jira', label: 'Jira', icon: '📋' },
  { id: 'linear', label: 'Linear', icon: '⚡' },
]

const GIT_PROVIDERS: ConnectionProvider[] = ['gitlab', 'github', 'bitbucket']
const AZURE_PROVIDERS: ConnectionProvider[] = ['azure_devops']
const NOTIFICATION_PROVIDERS: ConnectionProvider[] = ['slack', 'discord']
const ISSUE_TRACKER_PROVIDERS: ConnectionProvider[] = ['jira', 'linear']

type FilterKey = 'all' | 'git' | 'notification' | 'issue_tracker'

function IdentityRow({ identity }: { identity: ConnectionIdentity }) {
  const initial = identity.name?.charAt(0)?.toUpperCase() ?? identity.username.charAt(0).toUpperCase()
  const content = (
    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-green-200">
      {identity.avatar_url ? (
        <img
          src={identity.avatar_url}
          alt={identity.name}
          className="w-5 h-5 rounded-full flex-shrink-0 object-cover"
        />
      ) : (
        <span className="w-5 h-5 rounded-full bg-green-200 text-green-800 text-[10px] font-bold flex items-center justify-center flex-shrink-0">
          {initial}
        </span>
      )}
      <span className="text-[12px] font-semibold text-green-800 leading-tight">
        {identity.name}
      </span>
      <span className="text-[12px] text-green-600">@{identity.username}</span>
    </div>
  )

  if (identity.web_url) {
    return (
      <a href={identity.web_url} target="_blank" rel="noopener noreferrer" className="block hover:opacity-80 transition-opacity">
        {content}
      </a>
    )
  }
  return content
}

export function ConnectionsPage() {
  const [filter, setFilter] = useState<FilterKey>('all')
  const [modalOpen, setModalOpen] = useState(false)
  const [setupInfoOpen, setSetupInfoOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [step, setStep] = useState<1 | 2>(1)
  const [provider, setProvider] = useState<ConnectionProvider | null>(null)
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(
    null
  )
  const queryClient = useQueryClient()

  const { data: connectionsData, isLoading } = useQuery({
    queryKey: ['connections', filter],
    queryFn: () =>
      connectionsApi.list(
        filter !== 'all' ? { category: filter } : undefined
      ),
  })
  const connections = connectionsData?.items ?? []

  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<Record<string, string>>()
  const authMode = watch('auth_mode') || 'entra'

  const openAdd = () => {
    setEditingId(null)
    setProvider(null)
    setStep(1)
    setTestResult(null)
    reset()
    setModalOpen(true)
  }

  const openEdit = (conn: Connection) => {
    setEditingId(conn.id)
    setProvider(conn.provider)
    setStep(2)
    setTestResult(null)
    reset({
      label: conn.label,
      url: (conn.config?.url as string) ?? '',
      organization: (conn.config?.organization as string) ?? '',
      auth_mode: (conn.config?.auth_mode as string) ?? 'entra',
      tenant_id: (conn.config?.tenant_id as string) ?? '',
    })
    setModalOpen(true)
  }

  const saveMutation = useMutation({
    mutationFn: (data: Record<string, string>) => {
      const credentials: Record<string, unknown> = {}
      if (data.token) credentials.token = data.token
      if (data.bot_token) credentials.bot_token = data.bot_token
      if (data.signing_secret) credentials.signing_secret = data.signing_secret
      if (data.email) credentials.email = data.email
      if (data.tenant_id) credentials.tenant_id = data.tenant_id
      if (data.client_id) credentials.client_id = data.client_id
      if (data.client_secret) credentials.client_secret = data.client_secret
      if (data.webhook_secret) credentials.webhook_secret = data.webhook_secret

      const config: Record<string, unknown> = {}
      if (data.url) config.url = data.url
      if (data.channel_id) config.channel_id = data.channel_id
      if (data.organization) config.organization = data.organization
      if (data.auth_mode) config.auth_mode = data.auth_mode
      if (data.tenant_id) config.tenant_id = data.tenant_id

      if (editingId) {
        const payload: ConnectionUpdateRequest = {
          label: data.label,
          is_default: data.is_default === 'on',
          is_active: true,
        }
        if (Object.keys(credentials).length > 0) payload.credentials = credentials
        if (Object.keys(config).length > 0) payload.config = config
        return connectionsApi.update(editingId, payload)
      }

      const payload: ConnectionCreateRequest = {
        provider: provider!,
        label: data.label,
        config,
        credentials,
        is_default: data.is_default === 'on',
      }
      return connectionsApi.create(payload)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] })
      toast.success(editingId ? 'Connection updated' : 'Connection added')
      setModalOpen(false)
    },
    onError: () => toast.error('Failed to save connection'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] })
      toast.success('Connection deleted')
    },
    onError: (err) => {
      const detail =
        axios.isAxiosError(err) && typeof err.response?.data?.detail === 'string'
          ? err.response.data.detail
          : 'Failed to delete connection'
      toast.error(detail)
    },
  })

  const defaultMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.setDefault(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['connections'] })
      toast.success('Set as default')
    },
  })

  const testMutation = useMutation({
    mutationFn: (id: string) => connectionsApi.test(id),
    onSuccess: (result) => {
      setTestResult(result)
      if (!modalOpen) {
        if (result.ok) toast.success(result.detail ?? 'Connection OK')
        else toast.error(result.detail ?? 'Connection test failed')
      }
    },
    onError: () => {
      const failResult: ConnectionTestResult = { ok: false, detail: 'Test failed' }
      setTestResult(failResult)
      if (!modalOpen) toast.error('Connection test failed')
    },
  })

  const onSubmit = (data: Record<string, string>) => {
    saveMutation.mutate(data)
  }

  const FILTERS: { key: FilterKey; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'git', label: 'Git' },
    { key: 'notification', label: 'Notification' },
    { key: 'issue_tracker', label: 'Issue Tracker' },
  ]

  return (
    <div>
      <PageHeader
        title="Connections"
        subtitle="Manage encrypted credentials for external services"
        actions={
          <button className="btn btn-primary" onClick={openAdd}>
            <Plus size={15} />
            Add Connection
          </button>
        }
      />

      <div className="flex gap-6">
        <div className="w-[180px] flex-shrink-0">
          <div className="rounded-[12px] border border-border bg-surface p-1.5 shadow-sm">
            <div className="space-y-1">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={cn(
                  'w-full rounded-[8px] border px-3 py-2 text-left text-[13px] transition-colors',
                  filter === key
                    ? 'border-accent/25 bg-accent-light font-semibold text-accent shadow-sm'
                    : 'border-transparent text-text-secondary hover:bg-bg hover:text-text-primary'
                )}
              >
                {label}
              </button>
            ))}
            </div>
          </div>
        </div>

        <div className="flex-1">
          {isLoading ? (
            <div className="py-16 text-center text-text-muted text-[13px]">
              Loading...
            </div>
          ) : connections.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Key}
                title="No connections yet"
                description="Add your first connection to enable Git, Slack, or issue tracker integrations"
                action={{ label: '+ Add Connection', onClick: openAdd }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              {connections.map((conn) => (
                <ConnectionRow
                  key={conn.id}
                  connection={conn}
                  onEdit={() => openEdit(conn)}
                  onDelete={() => {
                    if (confirm('Delete this connection?'))
                      deleteMutation.mutate(conn.id)
                  }}
                  onTest={() => testMutation.mutate(conn.id)}
                  onSetDefault={() => defaultMutation.mutate(conn.id)}
                  onSetupInfo={conn.provider === 'slack' ? () => setSetupInfoOpen(true) : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <SlackSetupInfoModal
        open={setupInfoOpen}
        onClose={() => setSetupInfoOpen(false)}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Connection' : 'Add Connection'}
        size="md"        footer={
          step === 2 ? (
            <>
              {!editingId && (
                <button
                  className="btn btn-secondary mr-auto"
                  onClick={() => setStep(1)}
                >
                  ← Back
                </button>
              )}
              {editingId && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    if (editingId) testMutation.mutate(editingId)
                  }}
                  disabled={testMutation.isPending}
                >
                  {testMutation.isPending ? 'Testing...' : 'Test Connection'}
                </button>
              )}
              <button
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit(onSubmit)}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending
                  ? 'Saving...'
                  : editingId
                  ? 'Save Changes'
                  : 'Add Connection'}
              </button>
            </>
          ) : undefined
        }
      >
        {step === 1 ? (
          <div>
            <p className="text-[13px] text-text-secondary mb-4">
              Select a provider to configure
            </p>
            <div className="grid grid-cols-3 gap-2">
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    setProvider(p.id)
                    setStep(2)
                  }}
                  className="flex flex-col items-center gap-2 p-4 border border-border rounded-[10px] hover:border-accent hover:bg-accent-light transition-colors"
                >
                  <span className="text-2xl">{p.icon}</span>
                  <span className="text-[13px] font-medium text-text-primary">
                    {p.label}
                  </span>
                  <span className="text-[11px] text-text-muted capitalize">
                    {CATEGORY_LABELS[PROVIDER_CATEGORIES[p.id]]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form className="space-y-4">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xl">
                {PROVIDERS.find((p) => p.id === provider)?.icon}
              </span>
              <p className="text-[14px] font-medium text-text-primary">
                {PROVIDERS.find((p) => p.id === provider)?.label}
              </p>
              <span className="text-[11px] text-text-muted capitalize px-2 py-0.5 bg-bg rounded-full border border-border">
                {provider && CATEGORY_LABELS[PROVIDER_CATEGORIES[provider]]}
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Label *</label>
              <input
                className={cn('input', errors.label && 'border-red-400')}
                placeholder={`e.g. Production ${PROVIDERS.find((p) => p.id === provider)?.label}`}
                {...register('label', { required: 'Label is required', maxLength: { value: 200, message: 'Max 200 characters' } })}
              />
              {errors.label && (
                <p className="text-[11px] text-red-600 mt-1">{errors.label.message}</p>
              )}
            </div>

            {provider && GIT_PROVIDERS.includes(provider) && (
              <>
                <div className="form-group">
                  <label className="form-label">
                    {provider === 'gitlab' ? 'GitLab' : provider === 'github' ? 'GitHub' : 'Bitbucket'} URL
                  </label>
                  <input
                    className="input"
                    placeholder={
                      provider === 'gitlab'
                        ? 'https://gitlab.com'
                        : provider === 'github'
                        ? 'https://github.com'
                        : 'https://bitbucket.org'
                    }
                    {...register('url')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Access Token *</label>
                  <CredentialInput
                    placeholder={
                      editingId
                        ? 'Leave blank to keep current token'
                        : 'glpat-xxxxxxxxxxxxxxxxxxxx'
                    }
                    {...register('token', { required: !editingId && 'Access token is required' })}
                  />
                  {errors.token && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.token.message}</p>
                  )}
                </div>
              </>
            )}

            {provider && AZURE_PROVIDERS.includes(provider) && (
              <>
                <div className="form-group">
                  <label className="form-label">Organization *</label>
                  <input
                    className="input"
                    placeholder="contoso"
                    {...register('organization', { required: 'Organization is required' })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Authentication</label>
                  <select className="input" defaultValue="entra" {...register('auth_mode')}>
                    <option value="entra">Microsoft Entra (recommended)</option>
                    <option value="pat">Organization-scoped PAT (pilot only)</option>
                  </select>
                </div>
                {authMode !== 'pat' ? (
                  <>
                    <div className="form-group">
                      <label className="form-label">Tenant ID *</label>
                      <input className="input" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" {...register('tenant_id', { required: !editingId && 'Tenant ID is required' })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Client ID *</label>
                      <input className="input" {...register('client_id', { required: !editingId && 'Client ID is required' })} />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Client secret *</label>
                      <CredentialInput placeholder={editingId ? 'Leave blank to keep current' : ''} {...register('client_secret', { required: !editingId && 'Client secret is required' })} />
                    </div>
                  </>
                ) : (
                  <div className="form-group">
                    <label className="form-label">Organization-scoped PAT *</label>
                    <CredentialInput
                      placeholder={editingId ? 'Leave blank to keep current token' : 'Do not use a global PAT'}
                      {...register('token', { required: !editingId && 'PAT is required' })}
                    />
                    <p className="mt-1 text-[11px] text-text-muted">Global PATs are rejected. Production path is Microsoft Entra client-credentials.</p>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Service Hook secret</label>
                  <CredentialInput placeholder={editingId ? 'Leave blank to keep current' : 'optional webhook secret'} {...register('webhook_secret')} />
                </div>
              </>
            )}

            {provider && NOTIFICATION_PROVIDERS.includes(provider) && (
              <>
                <div className="form-group">
                  <label className="form-label">Channel ID</label>
                  <input
                    className="input"
                    placeholder="C123ABC456"
                    {...register('channel_id')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Bot Token *</label>
                  <CredentialInput
                    placeholder={editingId ? 'Leave blank to keep current' : 'xoxb-...'}
                    {...register('bot_token', { required: !editingId && 'Bot token is required' })}
                  />
                  {errors.bot_token && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.bot_token.message}</p>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">Signing Secret *</label>
                  <CredentialInput
                    placeholder={editingId ? 'Leave blank to keep current' : ''}
                    {...register('signing_secret', { required: !editingId && 'Signing secret is required' })}
                  />
                  {errors.signing_secret && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.signing_secret.message}</p>
                  )}
                </div>
              </>
            )}

            {provider && ISSUE_TRACKER_PROVIDERS.includes(provider) && (
              <>
                <div className="form-group">
                  <label className="form-label">
                    {provider === 'jira' ? 'Jira' : 'Linear'} URL
                  </label>
                  <input
                    className="input"
                    placeholder={
                      provider === 'jira'
                        ? 'https://yourorg.atlassian.net'
                        : 'https://linear.app'
                    }
                    {...register('url')}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">API Token *</label>
                  <CredentialInput
                    placeholder={
                      editingId
                        ? 'Leave blank to keep current token'
                        : provider === 'jira'
                        ? 'ATATT3...'
                        : 'lin_api_...'
                    }
                    {...register('token', { required: !editingId && 'API token is required' })}
                  />
                  {errors.token && (
                    <p className="text-[11px] text-red-600 mt-1">{errors.token.message}</p>
                  )}
                </div>
                {provider === 'jira' && (
                  <div className="form-group">
                    <label className="form-label">Email</label>
                    <input
                      className="input"
                      placeholder="user@company.com"
                      {...register('email')}
                    />
                  </div>
                )}
              </>
            )}

            <div className="form-group">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-accent"
                  {...register('is_default')}
                />
                <span className="text-[13px] text-text-primary">
                  Set as default for {provider && CATEGORY_LABELS[PROVIDER_CATEGORIES[provider]]}
                </span>
              </label>
            </div>

            {testResult && (
              <div
                className={cn(
                  'rounded-[6px] border px-3 py-2 text-[13px]',
                  testResult.ok
                    ? 'bg-green-50 text-green-700 border-green-200'
                    : 'bg-red-50 text-red-700 border-red-200'
                )}
              >
                <div className="flex items-center gap-2">
                  {testResult.ok ? (
                    <CheckCircle2 size={14} className="flex-shrink-0" />
                  ) : (
                    <XCircle size={14} className="flex-shrink-0" />
                  )}
                  <span>
                    {testResult.detail ?? (testResult.ok ? 'Connection OK' : 'Connection failed')}
                  </span>
                </div>
                {testResult.ok && testResult.identity && (
                  <IdentityRow identity={testResult.identity} />
                )}
              </div>
            )}
          </form>
        )}
      </Modal>
    </div>
  )
}

function ConnectionRow({  connection,
  onEdit,
  onDelete,
  onTest,
  onSetDefault,
  onSetupInfo,
}: {
  connection: Connection
  onEdit: () => void
  onDelete: () => void
  onTest: () => void
  onSetDefault: () => void
  onSetupInfo?: () => void
}) {
  const providerInfo = PROVIDERS.find((p) => p.id === connection.provider)
  const configUrl = (connection.config as Record<string, unknown>)?.url as
    | string
    | undefined
  const maskedToken = connection.credentials_masked?.token as
    | string
    | undefined

  return (
    <div className="card group overflow-hidden p-0 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] border border-border bg-bg text-xl">
          {providerInfo?.icon ?? '🔗'}
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1 flex items-center gap-2 flex-wrap">
            <p className="text-[15px] font-semibold text-text-primary">
              {connection.label}
            </p>
            {connection.is_default && (
              <span className="flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                <Star size={10} />
                Default
              </span>
            )}
            {!connection.is_active && (
              <span className="rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-500">
                Inactive
              </span>
            )}
          </div>

          <p className="mb-2 text-[12px] text-text-secondary">
            {connection.provider}{configUrl && ` · ${configUrl}`}
            {connection.provider === 'azure_devops' && connection.config?.organization ? ` · ${(connection.config.organization as string)}` : ''}
          </p>

          {maskedToken ? (
            <p className="text-[12px] font-mono text-text-muted">
              Token: {maskedToken}
            </p>
          ) : (
            <p className="text-[12px] italic text-text-muted">
              No token preview available.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-border bg-bg/60 px-5 py-2.5">
        <p className="text-[11px] text-text-muted capitalize">
          {providerInfo?.label ?? connection.provider} connection
        </p>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            className="btn btn-secondary btn-sm"
            onClick={onTest}
          >
            Test
          </button>
          {onSetupInfo && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={onSetupInfo}
            >
              <Info size={13} />
              Setup Info
            </button>
          )}
          {!connection.is_default && (
            <button
              className="btn btn-secondary btn-sm"
              onClick={onSetDefault}
            >
              Set Default
            </button>
          )}
          <button className="btn btn-secondary btn-sm" onClick={onEdit}>
            <Edit2 size={13} />
            Edit
          </button>
          <button
            className="btn btn-secondary btn-sm text-red-600"
            onClick={onDelete}
          >
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Slack Setup Info modal
// ---------------------------------------------------------------------------

function buildManifestYaml(apiHost: string): string {
  return `display_information:
  name: Dynamate
  description: AI coding agent assistant
  background_color: "#1a1d29"
features:
  bot_user:
    display_name: Dynamate
    always_online: true
oauth_config:
  scopes:
    bot:
      - app_mentions:read
      - channels:history
      - groups:history
      - im:history
      - chat:write
      - chat:write.public
      - users:read
      - conversations.list
settings:
  event_subscriptions:
    request_url: ${apiHost}/webhooks/slack/events
    bot_events:
      - app_mention
      - message.channels
      - message.groups
      - message.im
  interactivity:
    is_enabled: true
    request_url: ${apiHost}/webhooks/slack/interactivity
  socket_mode_enabled: false
  token_rotation_enabled: false`
}

function CopyableField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div className="flex items-center gap-2">
        <input
          readOnly
          className="input font-mono text-[12px] flex-1"
          value={value}
        />
        <button className="btn btn-secondary btn-sm flex-shrink-0" onClick={copy}>
          {copied ? <Check size={13} className="text-green-600" /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </div>
  )
}

function SlackSetupInfoModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [manifestCopied, setManifestCopied] = useState(false)
  const apiHost = import.meta.env.VITE_API_URL ?? window.location.origin
  const eventsUrl = `${apiHost}/webhooks/slack/events`
  const interactivityUrl = `${apiHost}/webhooks/slack/interactivity`
  const manifest = buildManifestYaml(apiHost)

  const copyManifest = () => {
    navigator.clipboard.writeText(manifest)
    setManifestCopied(true)
    setTimeout(() => setManifestCopied(false), 2000)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Slack App Setup Info"
      size="md"
      footer={
        <button className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      <div className="space-y-5">
        <p className="text-[13px] text-text-secondary">
          Use these URLs when configuring your Slack App in the{' '}
          <a
            href="https://api.slack.com/apps"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-0.5 text-accent hover:underline"
          >
            Slack API dashboard
            <ExternalLink size={11} />
          </a>
          .
        </p>

        <CopyableField label="Events Request URL" value={eventsUrl} />
        <CopyableField label="Interactivity Request URL" value={interactivityUrl} />

        <div className="form-group">
          <div className="flex items-center justify-between mb-1">
            <label className="form-label">App Manifest (YAML)</label>
            <button
              className="btn btn-secondary btn-sm"
              onClick={copyManifest}
            >
              {manifestCopied ? (
                <Check size={13} className="text-green-600" />
              ) : (
                <Copy size={13} />
              )}
              {manifestCopied ? 'Copied' : 'Copy All'}
            </button>
          </div>
          <pre className="bg-bg border border-border rounded-[8px] p-3 text-[11px] font-mono text-text-secondary overflow-x-auto whitespace-pre leading-relaxed max-h-64 overflow-y-auto">
            {manifest}
          </pre>
        </div>

        <a
          href="https://api.slack.com/apps"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 btn btn-secondary w-full justify-center"
        >
          <ExternalLink size={14} />
          Open Slack App Dashboard
        </a>
      </div>
    </Modal>
  )
}
