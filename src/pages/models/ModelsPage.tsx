import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Cpu, Edit2, Plus, Trash2, Zap } from 'lucide-react'
import { modelEndpointsApi } from '../../lib/api'
import { apiErrorDetail } from '../../lib/apiError'
import { CredentialInput } from '../../components/ui/CredentialInput'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { PageHeader } from '../../components/ui/PageHeader'
import { cn } from '../../lib/utils'
import type { ModelEndpoint, ModelEndpointUpdateRequest } from '../../types'

const MODELS_QUERY = ['model-endpoints']

/** What the last test or delete of one model reported; shown on that model's card. */
interface Notice {
  ok: boolean
  detail: string
}

type FormState = { editing: ModelEndpoint | null }

export function ModelsPage() {
  const [form, setForm] = useState<FormState | null>(null)
  const [notices, setNotices] = useState<Record<string, Notice>>({})
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: MODELS_QUERY,
    queryFn: () => modelEndpointsApi.list(),
  })
  const models = data?.items ?? []

  const report = (id: string, notice: Notice) =>
    setNotices((previous) => ({ ...previous, [id]: notice }))

  const testMutation = useMutation({
    mutationFn: (id: string) => modelEndpointsApi.test(id),
    onSuccess: (result, id) => report(id, result),
    onError: (_error, id) =>
      report(id, { ok: false, detail: 'The test could not be run: the platform did not answer.' }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => modelEndpointsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MODELS_QUERY })
      toast.success('Model deleted')
    },
    onError: (error, id) =>
      report(id, { ok: false, detail: apiErrorDetail(error, 'The model could not be deleted.') }),
  })

  const openCreate = () => setForm({ editing: null })

  return (
    <div>
      <PageHeader
        title="Models"
        subtitle="Models behind a gateway such as LiteLLM that agents can work with"
        actions={
          <button className="btn btn-primary" onClick={openCreate}>
            <Plus size={15} />
            New Model
          </button>
        }
      />

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">Loading models...</div>
      ) : models.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Cpu}
            title="No models defined"
            description="Define a model behind your gateway, then choose it on an agent"
            action={{ label: '+ New Model', onClick: openCreate }}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {models.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              notice={notices[model.id]}
              testing={testMutation.isPending && testMutation.variables === model.id}
              onTest={() => testMutation.mutate(model.id)}
              onEdit={() => setForm({ editing: model })}
              onDelete={() => {
                if (confirm(`Delete the model "${model.name}"?`)) deleteMutation.mutate(model.id)
              }}
            />
          ))}
        </ul>
      )}

      {form && (
        <ModelFormModal
          editing={form.editing}
          onClose={() => setForm(null)}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: MODELS_QUERY })
            setForm(null)
          }}
        />
      )}
    </div>
  )
}

interface ModelCardProps {
  model: ModelEndpoint
  notice?: Notice
  testing: boolean
  onTest: () => void
  onEdit: () => void
  onDelete: () => void
}

function ModelCard({ model, notice, testing, onTest, onEdit, onDelete }: ModelCardProps) {
  return (
    <li aria-label={model.name} className="card overflow-hidden p-0">
      <div className="flex items-start gap-4 px-5 py-4">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-[12px] border border-border bg-bg">
          <Cpu size={20} className="text-text-muted" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-semibold text-text-primary">{model.name}</p>
          <p className="mb-2 text-[12px] font-mono text-text-muted">{model.model_name}</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
            <dt className="text-text-muted">Gateway</dt>
            <dd className="truncate font-mono text-text-secondary">{model.base_url}</dd>
            <dt className="text-text-muted">Context window</dt>
            <dd className="text-text-secondary">
              {model.context_window != null
                ? `${model.context_window.toLocaleString('en-US')} tokens`
                : 'Not stated'}
            </dd>
            <dt className="text-text-muted">Key</dt>
            <dd className="font-mono text-text-secondary">{model.api_key_masked}</dd>
          </dl>
        </div>

        <div className="flex flex-shrink-0 items-center gap-2 self-start">
          <button className="btn btn-secondary btn-sm" onClick={onTest} disabled={testing}>
            <Zap size={13} />
            {testing ? 'Testing...' : 'Test'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={onEdit}>
            <Edit2 size={13} />
            Edit
          </button>
          <button className="btn btn-danger btn-sm" onClick={onDelete}>
            <Trash2 size={13} />
            Delete
          </button>
        </div>
      </div>

      {notice && (
        <p
          role={notice.ok ? 'status' : 'alert'}
          className={cn(
            'border-t border-border px-5 py-2.5 text-[12px]',
            notice.ok ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
          )}
        >
          {notice.detail}
        </p>
      )}
    </li>
  )
}

const tokens = z
  .string()
  .trim()
  .refine((value) => value === '' || (/^\d+$/.test(value) && Number(value) > 0), {
    message: 'Context window must be a positive number of tokens',
  })

/** When editing, an empty key means "keep the stored one". */
function formSchema(editing: boolean) {
  return z.object({
    name: z.string().trim().min(1, 'Name is required'),
    base_url: z.string().trim().min(1, 'Gateway address is required'),
    model_name: z.string().trim().min(1, 'Model name is required'),
    api_key: editing ? z.string().trim() : z.string().trim().min(1, 'Gateway key is required'),
    context_window: tokens,
  })
}

type FormValues = z.infer<ReturnType<typeof formSchema>>

interface ModelFormModalProps {
  editing: ModelEndpoint | null
  onClose: () => void
  onSaved: () => void
}

function ModelFormModal({ editing, onClose, onSaved }: ModelFormModalProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema(editing !== null)),
    defaultValues: {
      name: editing?.name ?? '',
      base_url: editing?.base_url ?? '',
      model_name: editing?.model_name ?? '',
      api_key: '',
      context_window: editing?.context_window != null ? String(editing.context_window) : '',
    },
  })

  const mutation = useMutation({
    mutationFn: (values: FormValues) => {
      const fields = {
        name: values.name,
        base_url: values.base_url,
        model_name: values.model_name,
        context_window: values.context_window === '' ? null : Number(values.context_window),
      }
      if (editing) {
        const changes: ModelEndpointUpdateRequest = { ...fields }
        if (values.api_key) changes.api_key = values.api_key
        return modelEndpointsApi.update(editing.id, changes)
      }
      return modelEndpointsApi.create({ ...fields, api_key: values.api_key })
    },
    onSuccess: () => {
      toast.success(editing ? 'Model updated' : 'Model added')
      onSaved()
    },
  })

  return (
    <Modal
      open
      onClose={onClose}
      title={editing ? 'Edit Model' : 'New Model'}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={handleSubmit((values) => mutation.mutate(values))}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? 'Saving...' : editing ? 'Save Changes' : 'Add Model'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {mutation.isError && (
          <p role="alert" className="rounded-[6px] border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
            {apiErrorDetail(mutation.error, 'The model could not be saved.')}
          </p>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="model-name">Name</label>
          <input
            id="model-name"
            className={cn('input', errors.name && 'input-error')}
            placeholder="e.g. Self-hosted coder"
            {...register('name')}
          />
          {errors.name && <p className="form-error">{errors.name.message}</p>}
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="model-base-url">Gateway address</label>
          <input
            id="model-base-url"
            className={cn('input font-mono text-[13px]', errors.base_url && 'input-error')}
            placeholder="http://litellm.internal:4000"
            {...register('base_url')}
          />
          {errors.base_url && <p className="form-error">{errors.base_url.message}</p>}
          <p className="text-[11px] text-text-muted">
            The gateway's root address, without /v1. It must be reachable from where the platform
            runs: inside Docker, 127.0.0.1 is the container itself.
          </p>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="model-model-name">Model name</label>
          <input
            id="model-model-name"
            className={cn('input font-mono text-[13px]', errors.model_name && 'input-error')}
            placeholder="e.g. poc-coder"
            {...register('model_name')}
          />
          {errors.model_name && <p className="form-error">{errors.model_name.message}</p>}
          <p className="text-[11px] text-text-muted">The name the gateway routes on</p>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="model-api-key">Gateway key</label>
          <CredentialInput
            id="model-api-key"
            autoComplete="off"
            placeholder={editing ? `Leave empty to keep ${editing.api_key_masked}` : 'sk-...'}
            error={errors.api_key?.message}
            {...register('api_key')}
          />
          <p className="text-[11px] text-text-muted">
            Stored encrypted. The agent's process receives this key, so use one that is limited to
            this purpose rather than the gateway's master key.
          </p>
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="model-context-window">Context window (tokens)</label>
          <input
            id="model-context-window"
            type="number"
            min={1}
            className={cn('input', errors.context_window && 'input-error')}
            placeholder="e.g. 128000"
            {...register('context_window')}
          />
          {errors.context_window && <p className="form-error">{errors.context_window.message}</p>}
          <p className="text-[11px] text-text-muted">
            Optional. Tells the agent CLI when to compact its context
          </p>
        </div>
      </div>
    </Modal>
  )
}
