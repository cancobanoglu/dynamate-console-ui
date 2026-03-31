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
} from '../../types'
import { cn } from '../../lib/utils'

const PROVIDER_CATEGORIES: Record<ConnectionProvider, string> = {
  gitlab: 'git',
  github: 'git',
  bitbucket: 'git',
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
  { id: 'slack', label: 'Slack', icon: '💬' },
  { id: 'discord', label: 'Discord', icon: '🎮' },
  { id: 'jira', label: 'Jira', icon: '📋' },
  { id: 'linear', label: 'Linear', icon: '⚡' },
]

const GIT_PROVIDERS: ConnectionProvider[] = ['gitlab', 'github', 'bitbucket']
const NOTIFICATION_PROVIDERS: ConnectionProvider[] = ['slack', 'discord']
const ISSUE_TRACKER_PROVIDERS: ConnectionProvider[] = ['jira', 'linear']

type FilterKey = 'all' | 'git' | 'notification' | 'issue_tracker'

export function ConnectionsPage() {
  const [filter, setFilter] = useState<FilterKey>('all')
  const [modalOpen, setModalOpen] = useState(false)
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

  const { register, handleSubmit, reset, formState: { errors } } = useForm<Record<string, string>>()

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

      const config: Record<string, unknown> = {}
      if (data.url) config.url = data.url
      if (data.channel_id) config.channel_id = data.channel_id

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

      <div className="flex gap-5">
        <div className="w-[160px] flex-shrink-0">
          <div className="space-y-0.5">
            {FILTERS.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={cn(
                  'w-full text-left px-3 py-2 rounded-[6px] text-[13px] transition-colors',
                  filter === key
                    ? 'bg-[#0F0F0E] text-white font-medium'
                    : 'text-text-secondary hover:bg-[#F8F7F4] hover:text-text-primary'
                )}
              >
                {label}
              </button>
            ))}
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
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Connection' : 'Add Connection'}
        size="md"
        footer={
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
                  className="flex flex-col items-center gap-2 p-4 border border-[#E8E6E0] rounded-[10px] hover:border-[#0F0F0E] hover:bg-[#F8F7F4] transition-colors"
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
              <span className="text-[11px] text-text-muted capitalize px-2 py-0.5 bg-[#F8F7F4] rounded-full border border-[#E8E6E0]">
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
                  className="w-4 h-4 accent-[#0F0F0E]"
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
                  'flex items-center gap-2 px-3 py-2 rounded-[6px] text-[13px]',
                  testResult.ok
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                )}
              >
                {testResult.ok ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <XCircle size={14} />
                )}
                {testResult.detail ?? (testResult.ok ? 'Connection OK' : 'Connection failed')}
              </div>
            )}
          </form>
        )}
      </Modal>
    </div>
  )
}

function ConnectionRow({
  connection,
  onEdit,
  onDelete,
  onTest,
  onSetDefault,
}: {
  connection: Connection
  onEdit: () => void
  onDelete: () => void
  onTest: () => void
  onSetDefault: () => void
}) {
  const providerInfo = PROVIDERS.find((p) => p.id === connection.provider)
  const configUrl = (connection.config as Record<string, unknown>)?.url as
    | string
    | undefined
  const maskedToken = connection.credentials_masked?.token as
    | string
    | undefined

  return (
    <div className="card flex items-center gap-4">
      <div className="w-9 h-9 rounded-[8px] bg-[#F8F7F4] border border-[#E8E6E0] flex items-center justify-center text-xl flex-shrink-0">
        {providerInfo?.icon ?? '🔗'}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-[14px] font-medium text-text-primary">
            {connection.label}
          </p>
          {connection.is_default && (
            <span className="flex items-center gap-0.5 text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-full">
              <Star size={10} />
              Default
            </span>
          )}
          {!connection.is_active && (
            <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded-full">
              Inactive
            </span>
          )}
        </div>
        <p className="text-[12px] text-text-secondary">
          {connection.provider}{configUrl && ` · ${configUrl}`}
        </p>
        {maskedToken && (
          <p className="text-[11px] font-mono text-text-muted mt-0.5">
            Token: {maskedToken}
          </p>
        )}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <button
          className="btn btn-secondary btn-sm"
          onClick={onTest}
        >
          Test
        </button>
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
  )
}
