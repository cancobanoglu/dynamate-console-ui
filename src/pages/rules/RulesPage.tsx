import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { Plus, Edit2, Trash2, AlertTriangle, Zap } from 'lucide-react'
import { rulesApi, agentsApi } from '../../lib/api'
import { EmptyState } from '../../components/ui/EmptyState'
import { PageHeader } from '../../components/ui/PageHeader'
import { Modal } from '../../components/ui/Modal'
import type { RuleCreateRequest, RuleUpdateRequest } from '../../types'

const TRIGGER_TYPES = [
  'gitlab_push',
  'gitlab_mr',
  'schedule',
  'slack_command',
  'webhook',
]

export function RulesPage() {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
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

  const { register, handleSubmit, reset } = useForm()

  const mutation = useMutation({
    mutationFn: (data: Record<string, unknown>) => {
      let triggerFilter: Record<string, unknown> = {}
      if (typeof data.trigger_filter === 'string' && data.trigger_filter) {
        try {
          triggerFilter = JSON.parse(data.trigger_filter)
        } catch {
          triggerFilter = {}
        }
      }

      if (editingId) {
        const payload: RuleUpdateRequest = {
          name: data.name as string,
          trigger_type: data.trigger_type as string,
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
        trigger_type: data.trigger_type as string,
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
      setModalOpen(false)
      reset()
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

  return (
    <div>
      <PageHeader
        title="Automation Rules"
        subtitle="Configure trigger-based task automation"
        actions={
          <button
            className="btn btn-primary opacity-60 cursor-not-allowed"
            disabled
            title="Coming in Phase 2"
          >
            <Plus size={15} />
            New Rule
          </button>
        }
      />

      <div className="mb-6 flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-[10px] px-4 py-3.5">
        <AlertTriangle size={16} className="text-amber-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-[14px] font-medium text-amber-900">
            Automation Rules — Phase 2
          </p>
          <p className="text-[13px] text-amber-800 mt-0.5">
            Trigger evaluation is not yet active. Rules can be configured but
            will not fire until the automation engine is enabled in a future
            release.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-text-muted text-[13px]">
          Loading rules...
        </div>
      ) : rules.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Zap}
            title="No automation rules"
            description="Automation rules will trigger tasks based on events like Git pushes, schedules, or Slack commands"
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
                <tr key={rule.id} className="hover:bg-[#FAFAF9]">
                  <td className="text-[13px] font-medium text-text-primary">
                    {rule.name}
                  </td>
                  <td>
                    <span className="text-[12px] px-2 py-0.5 bg-[#F8F7F4] border border-[#E8E6E0] rounded-full text-text-secondary font-mono">
                      {rule.trigger_type}
                    </span>
                  </td>
                  <td className="text-[13px] text-text-secondary">
                    {getAgentName(rule.agent_id)}
                  </td>
                  <td className="text-[13px] text-text-secondary">{rule.priority}</td>
                  <td>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rule.is_active}
                        className="sr-only"
                        onChange={() =>
                          toggleMutation.mutate({
                            id: rule.id,
                            is_active: !rule.is_active,
                          })
                        }
                      />
                      <div
                        className={`w-9 h-5 rounded-full transition-colors ${
                          rule.is_active ? 'bg-[#0F0F0E]' : 'bg-gray-200'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 bg-white rounded-full shadow transition-transform mt-0.5 ${
                            rule.is_active
                              ? 'translate-x-4 ml-0.5'
                              : 'translate-x-0.5'
                          }`}
                        />
                      </div>
                    </label>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setEditingId(rule.id)
                          reset({
                            name: rule.name,
                            trigger_type: rule.trigger_type,
                            agent_id: rule.agent_id ?? '',
                            priority: rule.priority,
                            task_template: rule.task_template ?? '',
                            trigger_filter: JSON.stringify(
                              rule.trigger_filter,
                              null,
                              2
                            ),
                            is_active: rule.is_active,
                          })
                          setModalOpen(true)
                        }}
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
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Rule' : 'New Rule'}
        size="md"
        footer={
          <>
            <button
              className="btn btn-secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={handleSubmit((d) =>
                mutation.mutate(d as Record<string, unknown>)
              )}
              disabled={mutation.isPending}
            >
              {mutation.isPending ? 'Saving...' : 'Save Rule'}
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="form-group">
            <label className="form-label">Name *</label>
            <input
              className="input"
              placeholder="e.g. Auto-fix failing tests"
              {...register('name', { required: true })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label">Trigger Type</label>
              <select className="select" {...register('trigger_type')}>
                {TRIGGER_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Agent</label>
              <select className="select" {...register('agent_id')}>
                <option value="">Select agent...</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Trigger Filter (JSON)</label>
            <textarea
              className="textarea textarea-mono"
              rows={4}
              placeholder='{"branch": "main", "changed_files": ["*.py"]}'
              {...register('trigger_filter')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Task Template</label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Describe the task to create when this rule fires..."
              {...register('task_template')}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="form-group">
              <label className="form-label">Priority</label>
              <input
                type="number"
                className="input"
                defaultValue={5}
                {...register('priority', { valueAsNumber: true })}
              />
            </div>
            <div className="form-group flex items-end">
              <label className="flex items-center gap-2 cursor-pointer mb-1">
                <input
                  type="checkbox"
                  className="w-4 h-4 accent-[#0F0F0E]"
                  {...register('is_active')}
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
