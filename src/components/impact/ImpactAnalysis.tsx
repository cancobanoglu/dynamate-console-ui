import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { AlertTriangle, Boxes, ClipboardList, Copy, GitBranch, Layers, Rocket, Search, Target } from 'lucide-react'
import { changeSetsApi, systemApi } from '../../lib/api'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { cn } from '../../lib/utils'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import type { ImpactEnvironment, ImpactModule, ImpactReport, ImpactRepository } from '../../types'

/**
 * What a change reaches, before it is made.
 *
 * Answers in the order they are acted on: what to check out first, then what
 * breaks, then what is running the affected code. Evidence classes are kept
 * distinct throughout — a module reaching a module is declared in a file; a
 * module reaching a deployable is inferred from them sharing a repository.
 */
export function ImpactAnalysis({ projectId }: { projectId: string }) {
  const [searchParams] = useSearchParams()
  const fromUrl = searchParams.get('seeds') ?? ''
  const [seed, setSeed] = useState(fromUrl)
  const [depth, setDepth] = useState(3)
  const [report, setReport] = useState<ImpactReport | null>(null)

  const analyse = useMutation({
    mutationFn: (seeds: string[]) => systemApi.impact(projectId, { seeds, depth }),
    onSuccess: setReport,
    onError: (error: { response?: { data?: { detail?: string } } }) => {
      setReport(null)
      toast.error(error?.response?.data?.detail ?? 'Could not work out the impact')
    },
  })

  // Arriving with ?seeds= — from a multi-repository change in flight, say —
  // should show the answer, not a filled-in box waiting to be submitted. The box
  // itself is already seeded by useState above; this only fires the request, and
  // guards against a re-render firing it twice. The section keys this component
  // on the parameter, so a different link remounts rather than needing the state
  // pushed back in from here.
  const autoRan = useRef(false)
  useEffect(() => {
    const seeds = fromUrl.split(',').map((s) => s.trim()).filter(Boolean)
    if (!seeds.length || autoRan.current) return
    autoRan.current = true
    analyse.mutate(seeds)
  }, [fromUrl, analyse])

  function run(event: React.FormEvent) {
    event.preventDefault()
    const seeds = seed.split(',').map((s) => s.trim()).filter(Boolean)
    if (seeds.length) analyse.mutate(seeds)
  }

  return (
    <div className="space-y-4">
      <form onSubmit={run} className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[260px] flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            className="input pl-8"
            placeholder="What are you about to change? A module, library or repository…"
            value={seed}
            onChange={(event) => setSeed(event.target.value)}
          />
        </div>
        <label className="flex items-center gap-1.5 text-[12px] text-text-secondary">
          Depth
          <select
            className="input w-[64px] py-1"
            value={depth}
            onChange={(event) => setDepth(Number(event.target.value))}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
        </label>
        <button className="btn btn-primary btn-sm" type="submit" disabled={analyse.isPending || !seed.trim()}>
          <Target size={13} />
          {analyse.isPending ? 'Tracing…' : 'Trace impact'}
        </button>
      </form>

      {!report && !analyse.isPending && (
        <p className="rounded-lg border border-dashed border-border p-4 text-[13px] text-text-muted">
          Name what you are about to change and this traces it out to the repositories you
          need to check out, the modules that would have to be rebuilt, and the environments
          running the affected code.
        </p>
      )}

      {report?.error && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
          {report.error}
        </p>
      )}

      {report && !report.error && <ImpactReportView report={report} projectId={projectId} />}
    </div>
  )
}

function ImpactReportView({ report, projectId }: { report: ImpactReport; projectId: string }) {
  const navigate = useNavigate()

  // The step the report existed for. Everything above says what a change
  // reaches; this turns that into the plan for making it, in the order the
  // dependencies allow.
  const plan = useMutation({
    mutationFn: async () => {
      const workItem = report.resolved_seeds
        .map((seed) => seed.match(/\b[A-Z][A-Z0-9]{1,9}-\d+\b/)?.[0])
        .find(Boolean)
      const created = await changeSetsApi.create(projectId, {
        title: `Change plan for ${report.resolved_seeds.slice(0, 3).join(', ')}`,
        objective: `Derived from the impact of ${report.seeds.join(', ')}`,
        work_item_ref: workItem,
        repository_ids: report.checkout.map((r) => r.repository_id),
        entity_keys: report.resolved_seeds,
      })
      return created
    },
    onSuccess: (created) => {
      toast.success('Change plan created')
      navigate(`/change-sets/${created.id}`)
    },
    onError: (error: { response?: { data?: { detail?: string } } }) =>
      toast.error(error?.response?.data?.detail ?? 'Could not create the change plan'),
  })

  const byDepth = useMemo(() => {
    const groups = new Map<number, ImpactModule[]>()
    for (const module of report.modules) {
      const list = groups.get(module.depth) ?? []
      list.push(module)
      groups.set(module.depth, list)
    }
    return [...groups.entries()].sort((a, b) => a[0] - b[0])
  }, [report.modules])

  const drifted = report.environments.filter((e) => e.in_current_snapshot === false).length

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="btn btn-primary btn-sm"
          onClick={() => plan.mutate()}
          disabled={plan.isPending || report.checkout.length === 0}
        >
          <ClipboardList size={13} />
          {plan.isPending ? 'Planning…' : 'Create change plan'}
        </button>
        <span className="text-[12px] text-text-muted">
          Turns this into a change set: {report.checkout.length} repositories, in the order
          their dependencies allow.
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-text-muted">
        <span>
          Matched <span className="font-mono text-text-primary">{report.resolved_seeds.join(', ')}</span>
        </span>
        <span><span className="font-mono text-text-primary">{report.module_count}</span> modules</span>
        <span><span className="font-mono text-text-primary">{report.checkout.length}</span> repositories</span>
        <span><span className="font-mono text-text-primary">{report.applications.length}</span> services</span>
        <span><span className="font-mono text-text-primary">{report.environments.length}</span> deployments</span>
        {report.truncated && <span className="text-amber-700">Result truncated — narrow the depth</span>}
      </div>

      <Section
        icon={GitBranch}
        title="Check out"
        subtitle="Shallowest first — a consumer cannot be rebuilt until what it consumes has been"
        action={<CopyClones repositories={report.checkout} />}
      >
        <ol className="space-y-1.5">
          {report.checkout.map((repo) => (
            <li key={repo.repository_id} className="flex items-start gap-3 text-[13px]">
              <span className="mt-0.5 w-14 flex-shrink-0 font-mono text-[11px] text-text-muted">
                step {repo.depth + 1}
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/projects/${projectId}/repositories/${repo.repository_id}`}
                  className="font-medium text-text-primary hover:text-accent"
                >
                  {repo.slug ?? repo.repository_id}
                </Link>
                <span className="ml-2 font-mono text-[11px] text-text-muted">
                  {repo.default_branch}
                </span>
                {repo.why && (
                  <p className="flex items-center gap-1 text-[11px] text-amber-700">
                    <AlertTriangle size={10} />
                    {repo.why}
                  </p>
                )}
                {repo.modules.length > 0 && (
                  <p className="truncate font-mono text-[11px] text-text-muted" title={repo.modules.join(', ')}>
                    {repo.modules.length} affected module{repo.modules.length === 1 ? '' : 's'}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section
        icon={Layers}
        title="Modules that would have to be rebuilt"
        subtitle="Declared Maven dependencies, by distance from the change"
        badge="FACT"
      >
        <div className="space-y-3">
          {byDepth.map(([depth, modules]) => (
            <div key={depth}>
              <p className="mb-1 text-[11px] uppercase tracking-wide text-text-muted">
                {depth === 0 ? 'Changing' : `${depth} step${depth === 1 ? '' : 's'} away`}
                <span className="ml-1.5 font-mono">{modules.length}</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {modules.map((module) => (
                  <span
                    key={module.id}
                    title={module.qualified_name ?? module.stable_key}
                    className={cn(
                      'rounded border px-1.5 py-0.5 font-mono text-[11px]',
                      module.is_seed
                        ? 'border-accent/40 bg-accent-light text-accent'
                        : 'border-border bg-bg text-text-secondary'
                    )}
                  >
                    {module.name}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {report.applications.length > 0 && (
        <Section
          icon={Boxes}
          title="Services built from the affected repositories"
          subtitle="Related by repository, not by a declared dependency — no file states this link"
          badge="INFERENCE"
        >
          <div className="flex flex-wrap gap-1.5">
            {report.applications.map((application) => (
              <span
                key={application.id}
                title={application.why}
                className="rounded border border-border bg-bg px-2 py-0.5 text-[12px] text-text-secondary"
              >
                {application.name}
                {application.port && <span className="ml-1 font-mono text-[10.5px] text-text-muted">:{application.port}</span>}
              </span>
            ))}
          </div>
        </Section>
      )}

      {report.environments.length > 0 && (
        <Section
          icon={Rocket}
          title="Environments running the affected code"
          subtitle={
            drifted > 0
              ? `${drifted} of ${report.environments.length} are on a commit this snapshot did not scan`
              : 'Every one is on a commit this snapshot scanned'
          }
          badge="FACT"
        >
          <EnvironmentTable environments={report.environments} />
        </Section>
      )}

      <p className="rounded-lg border border-border bg-surface-muted p-3 text-[12px] text-text-muted">
        {report.coverage_note}
      </p>
    </div>
  )
}

function EnvironmentTable({ environments }: { environments: ImpactEnvironment[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[12.5px]">
        <thead className="text-[10.5px] uppercase tracking-wide text-text-muted">
          <tr>
            <th className="py-1.5">Environment</th>
            <th>Service</th>
            <th>Running</th>
            <th>Commit</th>
          </tr>
        </thead>
        <tbody>
          {environments.map((environment) => (
            <tr key={`${environment.release}|${environment.service_key}`} className="border-t border-border">
              <td className="py-1.5">{environment.release}</td>
              <td className="text-text-secondary">{environment.service_key}</td>
              <td className="font-mono text-[11px] text-text-secondary">{environment.image ?? '—'}</td>
              <td
                className={cn(
                  'font-mono text-[11px]',
                  environment.in_current_snapshot ? 'text-accent' : 'text-amber-700'
                )}
                title={
                  environment.in_current_snapshot
                    ? 'This snapshot scanned that commit'
                    : 'This snapshot did not scan that commit — the map describes different code'
                }
              >
                {environment.short_sha ?? '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CopyClones({ repositories }: { repositories: ImpactRepository[] }) {
  const clones = repositories
    .filter((r) => r.repo_url)
    .map((r) => `git clone --branch ${r.default_branch ?? 'main'} ${r.repo_url}`)
    .join('\n')
  if (!clones) return null
  return (
    <button
      className="btn btn-secondary btn-sm"
      onClick={() => {
        navigator.clipboard.writeText(clones)
        toast.success(`Copied ${repositories.length} clone commands`)
      }}
    >
      <Copy size={12} />
      Copy clone commands
    </button>
  )
}

function Section({
  icon: Icon,
  title,
  subtitle,
  badge,
  action,
  children,
}: {
  icon: typeof Layers
  title: string
  subtitle: string
  badge?: string
  action?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 text-[14px] font-semibold text-text-primary">
            <Icon size={14} />
            {title}
            {badge && <EvidenceBadge value={badge} />}
          </h3>
          <p className="text-[12px] text-text-muted">{subtitle}</p>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
