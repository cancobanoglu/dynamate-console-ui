import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ArrowLeft } from 'lucide-react'
import { changeSetsApi } from '../../lib/api'
import { PageHeader } from '../../components/ui/PageHeader'
import { TabSection } from '../../components/ui/TabSection'
import { EvidenceList } from '../../components/evidence/EvidenceList'
import { EvidenceBadge } from '../../components/evidence/EvidenceBadge'

export function ChangeSetDetail() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const { data } = useQuery({
    queryKey: ['change-set', id],
    queryFn: () => changeSetsApi.get(id!),
    enabled: !!id,
  })
  const approve = useMutation({
    mutationFn: () => changeSetsApi.approve(id!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['change-set', id] })
      toast.success('Change set approved')
    },
    onError: () => toast.error('Cannot approve this plan'),
  })

  if (!data) return <p className="text-[13px] text-text-muted">Loading…</p>

  return (
    <div>
      <Link to={-1 as never} className="mb-3 inline-flex items-center gap-1 text-[13px] text-text-muted">
        <ArrowLeft size={14} /> Back
      </Link>
      <PageHeader
        title={data.title}
        subtitle={data.objective || 'Evidence-backed multi-repository plan'}
        actions={
          <button className="btn btn-primary" disabled={data.status === 'blocked' || approve.isPending} onClick={() => approve.mutate()}>
            Approve plan
          </button>
        }
      />
      {data.stale && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-800">
          This plan is stale relative to the current snapshot.
        </div>
      )}
      <TabSection title="Dependency order">
        <ol className="space-y-3">
          {data.steps.map((step) => (
            <li key={step.step_index} className="rounded-lg border border-border px-3 py-2">
              <div className="mb-1 flex items-center gap-2">
                <span className="text-[12px] text-text-muted">Step {step.step_index + 1}</span>
                <span className="font-medium">{step.title}</span>
                <EvidenceBadge value="FACT" />
              </div>
              <p className="text-[13px] text-text-secondary">{step.reason}</p>
              <div className="mt-2">
                <EvidenceList items={step.evidence} />
              </div>
            </li>
          ))}
        </ol>
      </TabSection>
      <TabSection title="Repositories">
        <ul className="space-y-2 text-[13px]">
          {data.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2">
              <div className="min-w-0">
                {/* The slug, not the foreign key: a plan rendered from ids is
                    technically the change set and unreadable as a plan. */}
                <span className="font-medium text-text-primary">
                  {item.repository_slug ?? item.repository_id}
                </span>
                {item.pull_request && (
                  <a
                    href={item.pull_request.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 font-mono text-[12px] text-accent"
                  >
                    !{item.pull_request.number} → {item.pull_request.target_branch}
                  </a>
                )}
              </div>
              <span className="whitespace-nowrap text-text-muted">{item.status}{item.pinned_sha ? ` · ${item.pinned_sha.slice(0, 10)}` : ''}</span>
            </li>
          ))}
        </ul>
      </TabSection>
    </div>
  )
}
