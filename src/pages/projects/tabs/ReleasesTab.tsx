import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, HelpCircle, Rocket, Scissors } from 'lucide-react'
import { changeSetsApi, releasesApi, systemApi } from '../../../lib/api'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import type { ManifestProposal } from '../../../types'
import { Link } from 'react-router-dom'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import type { ReleaseRecord } from '../../../types'
import { useT } from '../../../i18n/context'
import { Tag } from '../../../components/ui/Tag'

/**
 * What we agreed to ship, as opposed to what is running.
 *
 * A release is created by freezing an environment: you cut it from what test is
 * running, and from that moment it stops moving while test carries on. That
 * freeze is the whole point — an environment answers "what is running", a
 * release answers "what did we agree to ship", and the second only means
 * anything because it stopped changing.
 */
export function ReleasesTab({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient()
  const [cutting, setCutting] = useState(false)
  const [name, setName] = useState('')
  const [candidate, setCandidate] = useState('RC1')
  const [environmentId, setEnvironmentId] = useState('')

  const { data, isLoading } = useQuery({
    queryKey: ['releases', projectId],
    queryFn: () => releasesApi.list(projectId),
  })
  const { data: environments } = useQuery({
    queryKey: ['environments', projectId],
    queryFn: () => systemApi.environments(projectId),
  })

  const cut = useMutation({
    mutationFn: () =>
      releasesApi.cut(projectId, { environment_id: environmentId, name: name.trim(), candidate }),
    onSuccess: (release) => {
      queryClient.invalidateQueries({ queryKey: ['releases', projectId] })
      toast.success(`${release.name} cut with ${release.artifacts.length} services`)
      setCutting(false)
      setName('')
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not cut the release'),
  })

  const items = data?.items ?? []
  const available = environments?.environments ?? []

  const t = useT()
  return (
    <div className="space-y-4">
      <TabSection
        title={t('releases.title')}
        description="Frozen from an environment — what we agreed to ship, not what happens to be running"
        actions={
          <button className="btn btn-primary btn-sm" onClick={() => setCutting((c) => !c)}>
            <Scissors size={13} />
            Cut a release
          </button>
        }
      >
        {cutting && (
          <div className="mb-3 space-y-2 rounded-lg border border-border bg-surface-muted p-3">
            <p className="text-sm text-text-secondary">
              Copies every service the environment runs, with its image, commit and BOM version,
              as they are now.
            </p>
            <div className="flex flex-wrap gap-2">
              <select
                className="input max-w-[220px]"
                value={environmentId}
                onChange={(event) => setEnvironmentId(event.target.value)}
              >
                <option value="">Freeze which environment?</option>
                {available.map((environment) => (
                  <option key={environment.id} value={environment.id}>
                    {environment.label} ({environment.service_count} services)
                  </option>
                ))}
              </select>
              <input
                className="input max-w-[140px]"
                placeholder={t('releases.name')}
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
              <input
                className="input max-w-[110px]"
                placeholder={t('releases.candidate')}
                value={candidate}
                onChange={(event) => setCandidate(event.target.value)}
              />
              <button
                className="btn btn-primary btn-sm"
                disabled={!environmentId || !name.trim() || cut.isPending}
                onClick={() => cut.mutate()}
              >
                {cut.isPending ? 'Freezing…' : 'Cut'}
              </button>
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="py-8 text-center text-base text-text-secondary">Loading…</p>
        ) : items.length === 0 ? (
          <EmptyState
            icon={Rocket}
            title={t('releases.none.title')}
            description="A release is cut from an environment. Freeze what test is running and it stops moving while test carries on."
            action={{ label: 'Cut a release', onClick: () => setCutting(true) }}
          />
        ) : (
          <div className="space-y-2">
            {items.map((release) => (
              <ReleaseRow key={release.id} release={release} />
            ))}
          </div>
        )}
      </TabSection>
    </div>
  )
}

function ReleaseRow({ release }: { release: ReleaseRecord }) {
  const t = useT()
  const queryClient = useQueryClient()
  const { data: scope } = useQuery({
    queryKey: ['release-scope', release.id],
    queryFn: () => releasesApi.scope(release.id),
    retry: false,
  })
  const { data: allChanges } = useQuery({
    queryKey: ['change-sets', release.project_id],
    queryFn: () => changeSetsApi.list(release.project_id),
  })
  const updateScope = useMutation({
    mutationFn: (body: { add?: string[]; remove?: string[] }) =>
      releasesApi.updateScope(release.id, body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['release-scope', release.id] })
      queryClient.invalidateQueries({ queryKey: ['release-readiness', release.id] })
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('release.scope.error')),
  })
  const scopedIds = new Set((scope?.changes ?? []).map((c) => c.id))
  const candidates = (allChanges?.items ?? []).filter((c) => !scopedIds.has(c.id))

  const [proposal, setProposal] = useState<ManifestProposal | null>(null)
  const [confirmApply, setConfirmApply] = useState(false)
  const preview = useMutation({
    mutationFn: (env: string) =>
      releasesApi.manifestProposal(release.id, { target_environment: env, apply: false }),
    onSuccess: setProposal,
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('release.manifest.error')),
  })
  const apply = useMutation({
    mutationFn: () =>
      releasesApi.manifestProposal(release.id, {
        target_environment: proposal!.target_environment,
        apply: true,
      }),
    onSuccess: (result) => {
      setProposal(null)
      if (result.applied) {
        toast.success(t('release.manifest.opened', { n: String(result.applied.number) }))
        window.open(result.applied.pull_request_url, '_blank', 'noopener')
      }
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? t('release.manifest.error')),
  })
  const { data: readiness } = useQuery({
    queryKey: ['release-readiness', release.id],
    queryFn: () => releasesApi.readiness(release.id),
    retry: false,
  })
  const { data: drift } = useQuery({
    queryKey: ['release-drift', release.id],
    queryFn: () => releasesApi.drift(release.id),
    retry: false,
  })

  return (
    <div className="rounded-lg border border-border bg-surface px-3 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-text-primary">{release.name}</span>
        {release.candidate && (
          <Tag className="font-mono text-sm font-normal">
            {release.candidate}
          </Tag>
        )}
        {release.environment && (
          <span className="text-sm text-text-secondary">cut from {release.environment}</span>
        )}
        {readiness && <ReadinessBadge readiness={readiness} />}
        <EvidenceBadge value="FACT" />
        <button
          className="btn btn-secondary btn-sm ml-auto"
          disabled={preview.isPending}
          onClick={() => preview.mutate('uat')}
        >
          {t('release.manifest.button', { env: 'UAT' })}
        </button>
        <span className="text-sm text-text-secondary">
          {release.artifacts.length} services
        </span>
      </div>

      {proposal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-scrim p-4" onClick={() => setProposal(null)}>
          <div
            className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-xl border border-border bg-surface p-4 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="mb-1 text-text-primary">
              {t('release.manifest.title', { release: proposal.release, env: proposal.target_environment.toUpperCase() })}
            </h2>
            <p className="mb-3 font-mono text-sm text-text-secondary">
              {proposal.repository}:{proposal.path} · {proposal.base_branch}
              {proposal.base_commit ? ` @ ${proposal.base_commit.slice(0, 10)}` : ''}
            </p>
            <p className="mb-2 text-sm text-text-secondary">
              {t('release.manifest.changes', {
                n: String(proposal.changes.length),
                u: String(proposal.unchanged),
                s: String(proposal.skipped.length),
              })}
            </p>
            {proposal.changes.length === 0 ? (
              <p className="text-sm text-text-secondary">{t('release.manifest.none')}</p>
            ) : (
              <ul className="mb-2 space-y-1">
                {proposal.changes.map((change) => (
                  <li key={change.service} className="rounded border border-border bg-bg px-2 py-1 font-mono text-sm">
                    <span className="font-semibold text-text-primary">{change.service}</span>
                    <br />
                    <span className="text-bad-fg line-through">{change.from}</span>{' '}
                    <span className="text-good-fg">{change.to}</span>
                  </li>
                ))}
              </ul>
            )}
            {proposal.skipped.length > 0 && (
              <ul className="mb-2 space-y-0.5">
                {proposal.skipped.map((skip) => (
                  <li key={skip.service} className="text-sm text-warning-fg">
                    {skip.service}: {skip.why}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex items-center justify-end gap-2">
              <button className="btn btn-secondary btn-sm" onClick={() => setProposal(null)}>
                {t('confirm.cancel')}
              </button>
              {proposal.changes.length > 0 && (
                <button
                  className="btn btn-primary btn-sm"
                  disabled={apply.isPending}
                  onClick={() => setConfirmApply(true)}
                >
                  {t('release.manifest.open')}
                </button>
              )}
            </div>
          </div>
          <ConfirmDialog
            open={confirmApply}
            body={t('release.manifest.confirm', {
              repo: proposal.repository,
              n: String(proposal.changes.length),
            })}
            busy={apply.isPending}
            onConfirm={() => {
              setConfirmApply(false)
              apply.mutate()
            }}
            onCancel={() => setConfirmApply(false)}
          />
        </div>
      )}

      {scope && (
        <div className="mt-2 rounded-md border border-border bg-bg px-2.5 py-2">
          <div className="mb-1.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-text-secondary">
              {t('release.scope.title')}
            </span>
            <Tag
              tone={scope.verdict === 'READY' ? 'good' : 'warning'}
              icon={scope.verdict === 'READY' ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />}
            >
              {t('release.scope.ready', { ready: String(scope.ready), total: String(scope.total) })}
            </Tag>
            <EvidenceBadge value="POLICY" />
          </div>
          {scope.changes.length === 0 ? (
            <p className="text-sm text-text-secondary">{t('release.scope.empty')}</p>
          ) : (
            <ul className="space-y-1">
              {scope.changes.map((change) => (
                <li key={change.id} className="flex flex-wrap items-center gap-2">
                  {change.ready ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-status-done" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full border border-status-waiting bg-warning-bg" />
                  )}
                  <Link to={`/change-sets/${change.id}`} className="font-bold text-text-primary hover:text-accent">
                    {change.work_item_ref ?? change.title}
                  </Link>
                  <Tag>
                    {change.state}
                  </Tag>
                  <button
                    className="text-sm text-text-secondary hover:text-danger-fg"
                    title={t('release.scope.remove')}
                    onClick={() => updateScope.mutate({ remove: [change.id] })}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
          {candidates.length > 0 && (
            <select
              className="mt-2 rounded-md border border-border bg-surface px-2 py-1 text-sm text-text-secondary"
              value=""
              disabled={updateScope.isPending}
              onChange={(event) => {
                if (event.target.value) updateScope.mutate({ add: [event.target.value] })
              }}
            >
              <option value="">{t('release.scope.add')}</option>
              {candidates.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.work_item_ref ? `${c.work_item_ref} — ` : ''}{c.title.slice(0, 60)}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {readiness && (readiness.reasons?.length ?? 0) > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {readiness.reasons!.map((reason) => (
            <li key={reason} className="text-sm text-warning-fg">
              · {reason}
            </li>
          ))}
        </ul>
      )}

      {drift && (
        <p className="mt-1.5 text-sm text-text-secondary">
          {drift.moved.length === 0 && drift.added.length === 0 ? (
            <>
              {drift.environment} has not moved since this was cut.
            </>
          ) : (
            <>
              {drift.environment} has moved on:{' '}
              <span className="text-text-primary">{drift.moved.length}</span> service
              {drift.moved.length === 1 ? '' : 's'} changed
              {drift.added.length > 0 && `, ${drift.added.length} added`} — the scope of the next
              candidate.
            </>
          )}
        </p>
      )}
    </div>
  )
}

function ReadinessBadge({ readiness }: { readiness: { status: string; risk?: string } }) {
  // UNKNOWN is never treated as PASS: not ready because we do not know enough is
  // a different state from not ready because something failed, and collapsing
  // them is how a release goes out on evidence nobody checked.
  const style =
    readiness.status === 'PASS'
      ? { tone: 'good' as const, icon: CheckCircle2, label: 'Ready' }
      : readiness.status === 'UNKNOWN'
        ? { tone: 'quiet' as const, icon: HelpCircle, label: 'Not enough evidence' }
        : { tone: 'warning' as const, icon: AlertTriangle, label: 'Blocked' }
  const Icon = style.icon
  return (
    <Tag tone={style.tone} icon={<Icon size={12} />}>
      {style.label}
      {readiness.risk && <span>· risk {readiness.risk}</span>}
    </Tag>
  )
}
