import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { RefreshCw, Rocket } from 'lucide-react'
import { releasesApi, systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { cn } from '../../../lib/utils'

/**
 * What is running where.
 *
 * The manual "Ingest release manifest" form is gone: nothing needed a human to
 * paste JSON any more, because the deployment sync reads the manifest
 * repository and fills this itself. Leaving the form as the way in said the
 * opposite of what was true.
 *
 * Named Environments because that is what these rows are — dev, test, uat and a
 * tenant's prod, each with what it currently runs. A release in the versioned,
 * immutable sense is a different object and gets its own screen when the model
 * splits.
 */
export function ReleasesTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['releases', projectId],
    queryFn: () => releasesApi.list(projectId),
  })

  const sync = useMutation({
    mutationFn: () => systemApi.syncDeployments(projectId),
    onSuccess: (result: { deployments?: number; resolved_to_commit?: number }) => {
      queryClient.invalidateQueries({ queryKey: ['releases', projectId] })
      queryClient.invalidateQueries({ queryKey: ['catalogue', projectId] })
      toast.success(
        `Read ${result.deployments ?? 0} deployments, ${result.resolved_to_commit ?? 0} traced to a commit`
      )
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not read deployment state'),
  })

  const items = data?.items ?? []

  return (
    <TabSection
      title="Environments"
      description="What each environment is running, read from the deployment manifests"
      actions={
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => sync.mutate()}
          disabled={sync.isPending}
        >
          <RefreshCw size={13} className={cn(sync.isPending && 'animate-spin')} />
          {sync.isPending ? 'Reading…' : 'Sync'}
        </button>
      }
    >
      {isLoading ? (
        <p className="py-8 text-center text-[13px] text-text-muted">Reading environments…</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No environment state yet"
          description="Sync reads the deployment manifests and records what each environment runs."
          action={{ label: 'Sync now', onClick: () => sync.mutate() }}
        />
      ) : (
        <ul className="space-y-2">
          {items.map((release) => (
            <li
              key={release.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
            >
              <div className="min-w-0">
                <Link
                  to={`/releases/${release.id}/workspace`}
                  className="font-medium text-text-primary hover:text-accent"
                >
                  {/* Only the name: `candidate` holds the sync timestamp, which
                      is bookkeeping and was leaking into the label. */}
                  {release.name}
                </Link>
                <p className="text-[12px] text-text-muted">
                  {release.artifacts.length} service{release.artifacts.length === 1 ? '' : 's'}
                  {release.customers.length > 0 && ` · ${release.customers.length} customer`}
                  {release.customers.length > 1 && 's'}
                </p>
              </div>
              <EvidenceBadge value="FACT" />
            </li>
          ))}
        </ul>
      )}
    </TabSection>
  )
}
