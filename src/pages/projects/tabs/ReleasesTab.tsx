import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, HelpCircle, Rocket, Scissors } from 'lucide-react'
import { releasesApi, systemApi } from '../../../lib/api'
import { EmptyState } from '../../../components/ui/EmptyState'
import { TabSection } from '../../../components/ui/TabSection'
import { EvidenceBadge } from '../../../components/evidence/EvidenceBadge'
import { cn } from '../../../lib/utils'
import type { ReleaseRecord } from '../../../types'
import { useT } from '../../../i18n/context'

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
            <p className="text-[12px] text-text-muted">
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
          <p className="py-8 text-center text-[13px] text-text-muted">Loading…</p>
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
        <span className="text-[14px] font-semibold text-text-primary">{release.name}</span>
        {release.candidate && (
          <span className="rounded-full border border-border bg-bg px-2 py-0.5 font-mono text-[11px] text-text-secondary">
            {release.candidate}
          </span>
        )}
        {release.environment && (
          <span className="text-[12px] text-text-muted">cut from {release.environment}</span>
        )}
        {readiness && <ReadinessBadge readiness={readiness} />}
        <EvidenceBadge value="FACT" />
        <span className="ml-auto text-[12px] text-text-muted">
          {release.artifacts.length} services
        </span>
      </div>

      {readiness && (readiness.reasons?.length ?? 0) > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {readiness.reasons!.map((reason) => (
            <li key={reason} className="text-[12px] text-amber-800">
              · {reason}
            </li>
          ))}
        </ul>
      )}

      {drift && (
        <p className="mt-1.5 text-[12px] text-text-muted">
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
      ? { className: 'border-accent/30 bg-accent-light text-accent', icon: CheckCircle2, label: 'Ready' }
      : readiness.status === 'UNKNOWN'
        ? { className: 'border-border bg-surface-muted text-text-muted', icon: HelpCircle, label: 'Not enough evidence' }
        : { className: 'border-amber-200 bg-amber-50 text-amber-800', icon: AlertTriangle, label: 'Blocked' }
  const Icon = style.icon
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium', style.className)}>
      <Icon size={11} />
      {style.label}
      {readiness.risk && <span className="opacity-70">· risk {readiness.risk}</span>}
    </span>
  )
}
