import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronDown, ChevronRight, RefreshCw, Rocket } from 'lucide-react'
import { systemApi } from '../../../lib/api'
import { useProvideAskAnchor } from '../../../components/copilot/askAnchorContext'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { ManifestPanel } from '../../../components/environments/ManifestPanel'
import { useT } from '../../../i18n/context'
import { cn } from '../../../lib/utils'
import type { EnvironmentService, EnvironmentState } from '../../../types'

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
  const t = useT()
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
  // Two environments open at once is not one anchor, so neither is claimed. The
  // id resolves the pack; the label is what a person recognises.
  const anchored = open.size === 1 ? environments.find((e) => e.id === [...open][0]) : undefined
  useProvideAskAnchor('environment', anchored?.id, anchored?.label)

  return (
    <TabSection
      title={t('environments.title')}
      description={t('environments.subtitle')}
      actions={
        <button className="btn btn-secondary btn-sm" onClick={() => sync.mutate()} disabled={sync.isPending}>
          <RefreshCw size={13} className={cn(sync.isPending && 'animate-spin')} />
          {sync.isPending ? t('environments.syncing') : t('environments.sync')}
        </button>
      }
    >
      {isLoading ? (
        <p className="py-8 text-center text-[13px] text-text-muted">{t('environments.syncing')}</p>
      ) : environments.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title={t('environments.none.title')}
          description={t('environments.none.description')}
          action={{ label: t('environments.sync'), onClick: () => sync.mutate() }}
        />
      ) : (
        <>
        {/* Where this screen's contents came from. A source the platform picked
            by name is a guess, and a guess belongs on screen rather than in a
            regex nobody opens. */}
        {data?.manifest_source && environments[0]?.source_repository && (
          <p
            className={cn(
              'mb-3 rounded-lg border px-3 py-2 text-[12px]',
              data.manifest_source.chosen_by === 'marked_repository'
                ? 'border-border bg-surface-muted text-text-secondary'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            )}
          >
            {t(
              data.manifest_source.chosen_by === 'marked_repository'
                ? 'environments.source.marked'
                : 'environments.source.guessed',
              { repository: environments[0].source_repository ?? '' }
            )}{' '}
            {environments[0].source_url && (
              <a
                href={environments[0].source_url}
                target="_blank"
                rel="noreferrer"
                className="text-accent underline decoration-dotted underline-offset-2"
              >
                {t('environments.source.open')} →
              </a>
            )}
          </p>
        )}

        <div className="space-y-2">
          {environments.map((environment) => (
            <EnvironmentCard
              projectId={projectId}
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
        </>
      )}
    </TabSection>
  )
}

/**
 * Three answers, not two.
 *
 * A commit the snapshot did not scan used to be coloured as though the
 * environment had drifted. Only one of these cases is drift; the others are the
 * scan not having read that code, which is a gap in what we know rather than a
 * problem with the environment.
 */
const RELATION = {
  scanned: { className: 'text-accent', titleKey: 'environments.relation.scanned' },
  other_commit: { className: 'text-amber-700', titleKey: 'environments.relation.otherCommit' },
  other_branch: { className: 'text-text-muted', titleKey: 'environments.relation.otherBranch' },
  repository_not_scanned: {
    className: 'text-text-muted',
    titleKey: 'environments.relation.repositoryNotScanned',
  },
  unknown: { className: 'text-text-muted', titleKey: 'environments.relation.unknown' },
} as const

function relationOf(service: EnvironmentService): keyof typeof RELATION {
  if (service.snapshot_relation && service.snapshot_relation in RELATION) {
    return service.snapshot_relation as keyof typeof RELATION
  }
  return service.in_current_snapshot ? 'scanned' : 'unknown'
}

function EnvironmentCard({
  environment,
  projectId,
  open,
  onToggle,
}: {
  environment: EnvironmentState
  projectId: string
  open: boolean
  onToggle: () => void
}) {
  const t = useT()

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
          {t('environments.services', { count: environment.service_count })}
        </span>
        {environment.source_path && (
          <ManifestPanel
            projectId={projectId}
            environmentId={environment.id}
            label={environment.label}
          />
        )}
        {environment.drifted > 0 && (
          // Running a commit on the branch we read, but not the one we read —
          // so every impact answer about this environment is about older code.
          <span
            className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-800"
            title="Running a commit on the branch the scan reads, but not the one it read"
          >
            {t('environments.otherCommits', { count: environment.drifted })}
          </span>
        )}
        {environment.not_read > 0 && (
          // Not a warning. Nothing is known about this code either way, and
          // dressing that up as divergence would hide the actual gap.
          <span
            className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-text-secondary"
            title={
              environment.branches.length > 0
                ? `Built from ${environment.branches.join(', ')}; the scan reads each repository's default branch`
                : 'The scan has not read this code'
            }
          >
            {t('environments.notRead', { count: environment.not_read })}
          </span>
        )}
        {environment.branches.length > 0 && (
          <span className="font-mono text-[11px] text-text-muted">
            {environment.branches.join(', ')}
          </span>
        )}
        <EvidenceBadge value="FACT" />
        {environment.synced_at && (
          <span className="ml-auto font-mono text-[11px] text-text-muted">
            {t('environments.synced', { date: new Date(environment.synced_at).toLocaleDateString() })}
          </span>
        )}
      </button>

      {open && (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full text-left text-[12.5px]">
            <thead className="text-[10.5px] uppercase tracking-wide text-text-muted">
              <tr>
                <th className="px-3 py-1.5">{t('environments.col.service')}</th>
                <th>{t('environments.col.running')}</th>
                <th>{t('environments.col.commit')}</th>
                <th>{t('environments.col.branch')}</th>
                <th>{t('environments.col.bom')}</th>
              </tr>
            </thead>
            <tbody>
              {environment.services.map((service) => (
                <tr key={service.service_key} className="border-t border-border">
                  <td className="px-3 py-1.5 text-text-primary">{service.service_key}</td>
                  <td className="font-mono text-[11px] text-text-secondary">
                    {/* The image tag carries the build id; the build is where its
                        run, its logs and its commit all are. */}
                    {service.build_url && service.image ? (
                      <a
                        href={service.build_url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-dotted underline-offset-2 hover:decoration-solid"
                        title={t('environments.openBuild')}
                      >
                        {service.image}
                      </a>
                    ) : (
                      (service.image ?? '—')
                    )}
                  </td>
                  <td
                    className={cn('font-mono text-[11px]', RELATION[relationOf(service)].className)}
                    title={t(RELATION[relationOf(service)].titleKey)}
                  >
                    {service.commit_url && service.short_sha ? (
                      <a
                        href={service.commit_url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-dotted underline-offset-2 hover:decoration-solid"
                      >
                        {service.short_sha}
                      </a>
                    ) : (
                      (service.short_sha ?? '—')
                    )}
                  </td>
                  <td className="font-mono text-[11px] text-text-muted">
                    {service.source_branch ?? '—'}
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
