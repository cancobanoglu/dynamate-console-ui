import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { hotfixesApi, releasesApi, systemApi } from '../../lib/api'
import { PageHeader } from '../../components/ui/PageHeader'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'
import { AskDynamateChip, AskDynamatePanel } from '../../components/copilot/AskDynamatePanel'
import { cn } from '../../lib/utils'

export function ReleaseWorkspacePage() {
  const { id } = useParams<{ id: string }>()
  const [askOpen, setAskOpen] = useState(() =>
    id ? window.sessionStorage.getItem(`dynamate.ask.open.release.${id}`) === 'true' : false
  )
  const [serviceKey, setServiceKey] = useState('')
  const [mainSha, setMainSha] = useState('')

  const { data } = useQuery({
    queryKey: ['release-workspace', id],
    queryFn: () => releasesApi.workspace(id!),
    enabled: !!id,
  })

  const projectId = data?.release.project_id
  const { data: system } = useQuery({
    queryKey: ['system', projectId, 'current'],
    queryFn: () => systemApi.current(projectId!),
    enabled: Boolean(projectId),
    retry: false,
  })

  function persistAsk(open: boolean) {
    setAskOpen(open)
    if (id) window.sessionStorage.setItem(`dynamate.ask.open.release.${id}`, String(open))
  }

  const hotfix = useMutation({
    mutationFn: () =>
      hotfixesApi.analyze(projectId || '', {
        release_id: id!,
        service_key: serviceKey,
        main_sha: mainSha || undefined,
      }),
    onSuccess: () => toast.success('Hotfix analysis recorded. Approval still required.'),
    onError: () => toast.error('Hotfix analysis failed'),
  })

  if (!data) return <p className="text-[13px] text-text-muted">Loading workspace…</p>
  const { release, readiness } = data

  return (
    <div className={cn('min-h-screen', askOpen && projectId && 'lg:pr-[400px]')}>
      <div className="px-4 py-5 sm:px-6 lg:px-8">
        <Link to={-1 as never} className="mb-3 inline-flex items-center gap-1 text-[13px] text-text-muted">
          <ArrowLeft size={14} /> Back
        </Link>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <PageHeader
            title={`${release.name} workspace`}
            subtitle={`${release.candidate || 'candidate'} · ${release.environment || 'unspecified environment'}`}
          />
          {projectId && (
            <button
              type="button"
              className={cn('btn', askOpen ? 'btn-primary' : 'btn-secondary')}
              onClick={() => persistAsk(!askOpen)}
            >
              <Sparkles size={14} />
              Ask Dynamate
            </button>
          )}
        </div>
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          Copilot and this workspace cannot mutate, approve, or deploy. Readiness UNKNOWN is never treated as PASS.
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <TabSection title="Readiness">
            <div className="mb-2 flex items-center gap-2">
              <span className="text-[18px] font-semibold">{readiness.status}</span>
              <EvidenceBadge value="POLICY" />
              <span className="text-[12px] text-text-muted">risk {readiness.risk}</span>
            </div>
            <ul className="space-y-1 text-[13px]">
              {(readiness.reasons || []).map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
              {(readiness.reasons || []).length === 0 && <li className="text-text-muted">No blocking reasons.</li>}
            </ul>
          </TabSection>
          <TabSection title="Artifacts">
            <ul className="space-y-2 text-[13px]">
              {release.artifacts.map((artifact) => (
                <li key={artifact.service_key} className="rounded-lg border border-border px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{artifact.service_key}</span>
                    <EvidenceBadge value="FACT" />
                  </div>
                  <p className="font-mono text-[12px] text-text-muted">{artifact.source_sha || 'missing SHA'}</p>
                  <p className="text-[12px] text-text-secondary">{artifact.image} {artifact.bom && `· BOM ${artifact.bom}`}</p>
                </li>
              ))}
            </ul>
          </TabSection>
        </div>
        <TabSection title="Customers">
          <ul className="space-y-2 text-[13px]">
            {release.customers.map((customer) => (
              <li key={customer.customer_name} className="flex justify-between rounded-lg border border-border px-3 py-2">
                <span>{customer.customer_name}</span>
                <span className="text-text-muted">
                  delivered {customer.delivered_version || '—'} · running {customer.running_version || 'UNKNOWN'}
                </span>
              </li>
            ))}
            {release.customers.length === 0 && <li className="text-text-muted">No customer delivery evidence.</li>}
          </ul>
        </TabSection>
        <TabSection title="Hotfix / backport" description="Always branch from the production SHA. Human approval required.">
          <div className="flex flex-wrap gap-2">
            <input className="input max-w-[200px]" placeholder="service key" value={serviceKey} onChange={(e) => setServiceKey(e.target.value)} />
            <input className="input max-w-[220px]" placeholder="current main SHA (optional)" value={mainSha} onChange={(e) => setMainSha(e.target.value)} />
            <button className="btn btn-secondary" disabled={!serviceKey || hotfix.isPending} onClick={() => hotfix.mutate()}>
              Analyze hotfix
            </button>
          </div>
          {hotfix.data && (
            <div className="mt-3 rounded-lg border border-border p-3 text-[13px]">
              <p>{hotfix.data.recommendation}</p>
              <p className="mt-1 font-mono text-[12px]">production SHA {hotfix.data.production_sha || 'UNKNOWN'}</p>
            </div>
          )}
        </TabSection>
      </div>

      {askOpen && projectId && (
        <AskDynamatePanel
          key={`${projectId}-${id}`}
          projectId={projectId}
          projectName={`${release.name} ${release.candidate || ''}`.trim()}
          snapshotStatus={system?.status}
          scopeType="release"
          scopeId={id}
          open={askOpen}
          onClose={() => persistAsk(false)}
        />
      )}
      {projectId && !askOpen && <AskDynamateChip onClick={() => persistAsk(true)} />}
    </div>
  )
}
