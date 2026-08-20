import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, ChevronRight, RefreshCw, Rocket } from 'lucide-react'
import { systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { cn } from '../../../lib/utils'
import type { EnvironmentState } from '../../../types'

/**
 * What is running where.
 *
 * Environments are not releases, which is why they now have their own model. A
 * release is versioned and immutable — 9.22 is 9.22 forever — while an
 * environment is whatever was last deployed to it, and that changes without any
 * release happening. Holding both in one table meant "what is running" and "what
 * did we ship" were the same record and neither could be asked properly.
 */
export function EnvironmentsTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState<Set<string>>(new Set())

  const { data, isLoading } = useQuery({
    queryKey: ['environments', projectId],
    queryFn: () => systemApi.environments(projectId),
  })

  const sync = useMutation({
    mutationFn: () => systemApi.syncDeployments(projectId),
    onSuccess: (result: { deployments?: number; resolved_to_commit?: number }) => {
      queryClient.invalidateQueries({ queryKey: ['environments', projectId] })
      queryClient.invalidateQueries({ queryKey: ['catalogue', projectId] })
      toast.success(
        `Read ${result.deployments ?? 0} deployments, ${result.resolved_to_commit ?? 0} traced to a commit`
      )
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not read deployment state'),
  })

  const environments = data?.environments ?? []

  return (
    <TabSection
      title="Environments"
      description="What each environment is running, read from the deployment manifests"
      actions={
        <button className="btn btn-secondary btn-sm" onClick={() => sync.mutate()} disabled={sync.isPending}>
          <RefreshCw size={13} className={cn(sync.isPending && 'animate-spin')} />
          {sync.isPending ? 'Reading…' : 'Sync'}
        </button>
      }
    >
      {isLoading ? (
        <p className="py-8 text-center text-[13px] text-text-muted">Reading environments…</p>
      ) : environments.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No environment state yet"
          description="Sync reads the deployment manifests and records what each environment runs."
          action={{ label: 'Sync now', onClick: () => sync.mutate() }}
        />
      ) : (
        <div className="space-y-2">
          {environments.map((environment) => (
            <EnvironmentCard
              key={environment.id}
              environment={environment}
              open={open.has(environment.id)}
              onToggle={() =>
                setOpen((current) => {
                  const next = new Set(current)
                  if (next.has(environment.id)) next.delete(environment.id)
                  else next.add(environment.id)
                  return next
                })
              }
            />
          ))}
        </div>
      )}
    </TabSection>
  )
}

function EnvironmentCard({
  environment,
  open,
  onToggle,
}: {
  environment: EnvironmentState
  open: boolean
  onToggle: () => void
}) {
  const drift = environment.not_in_snapshot
  return (
    <div className="rounded-lg border border-border bg-surface">
      <button className="flex w-full items-center gap-2 px-3 py-2.5 text-left" onClick={onToggle} aria-expanded={open}>
        {open ? (
          <ChevronDown size={14} className="flex-shrink-0 text-text-muted" />
        ) : (
          <ChevronRight size={14} className="flex-shrink-0 text-text-muted" />
        )}
        <span className="text-[14px] font-medium text-text-primary">{environment.name}</span>
        {environment.tenant && (
          <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] text-text-secondary">
            {environment.tenant}
          </span>
        )}
        <span className="text-[12px] text-text-muted">
          {environment.service_count} service{environment.service_count === 1 ? '' : 's'}
        </span>
        {drift > 0 && (
          // The number worth seeing per environment: how much of it is running
          // code the published snapshot never scanned, so every impact answer
          // about it is about different code.
          <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800">
            {drift} not in snapshot
          </span>
        )}
        <EvidenceBadge value="FACT" />
        {environment.synced_at && (
          <span className="ml-auto font-mono text-[11px] text-text-muted">
            synced {new Date(environment.synced_at).toLocaleDateString()}
          </span>
        )}
      </button>

      {open && (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full text-left text-[12.5px]">
            <thead className="text-[10.5px] uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-3 py-1.5">Service</th>
                <th>Running</th>
                <th>Commit</th>
                <th>BOM</th>
              </tr>
            </thead>
            <tbody>
              {environment.services.map((service) => (
                <tr key={service.service_key} className="border-t border-border">
                  <td className="px-3 py-1.5 text-text-primary">{service.service_key}</td>
                  <td className="font-mono text-[11px] text-text-secondary">{service.image ?? '—'}</td>
                  <td
                    className={cn(
                      'font-mono text-[11px]',
                      service.in_current_snapshot ? 'text-accent' : 'text-amber-700'
                    )}
                    title={
                      service.in_current_snapshot
                        ? 'This snapshot scanned that commit'
                        : 'This snapshot did not scan that commit'
                    }
                  >
                    {service.short_sha ?? '—'}
                  </td>
                  <td className="font-mono text-[11px] text-text-muted">
                    {service.bom_version ?? '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
