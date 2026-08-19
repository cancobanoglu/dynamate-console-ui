import { CheckCircle2, Circle, Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import type { ActiveScan } from '../../types'

/**
 * What a running scan is doing, while it does it.
 *
 * The scan's own status writes live in its transaction and are invisible until
 * it commits, so the console used to show "queued" from start to finish and the
 * only observable states were the two nobody can act on. Progress is now
 * published on a separate session, and this renders it.
 *
 * Nothing here is estimated. The phases are the pipeline's own and the counts
 * are things that have happened, so a scan that stalls shows where it stalled
 * rather than a bar that keeps moving.
 */
const PHASES = [
  { key: 'queued', label: 'Queued' },
  { key: 'resolving', label: 'Cloning repositories' },
  { key: 'extracting', label: 'Reading manifests' },
  { key: 'linking', label: 'Building the graph' },
  { key: 'publishing', label: 'Publishing' },
]

export function ScanProgressPanel({ scan }: { scan: ActiveScan }) {
  const progress = scan.progress ?? {}
  const phase = progress.phase ?? scan.status
  const currentIndex = Math.max(0, PHASES.findIndex((p) => p.key === phase))
  const total = progress.repositories_total ?? 0
  const done = progress.repositories_done ?? 0
  const failed = progress.repositories_failed ?? 0

  return (
    <div className="rounded-lg border border-accent/30 bg-accent-light/40 p-3">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Loader2 size={13} className="animate-spin text-accent" />
        <span className="text-[13px] font-medium text-text-primary">Scan in progress</span>
        {scan.trigger && (
          <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-text-muted">
            {scan.trigger}
          </span>
        )}
        {progress.current_repository && (
          <span className="truncate font-mono text-[11px] text-text-muted">
            {progress.current_repository}
          </span>
        )}
      </div>

      <ol className="mb-2.5 flex flex-wrap gap-x-4 gap-y-1">
        {PHASES.map((step, index) => {
          const state = index < currentIndex ? 'done' : index === currentIndex ? 'active' : 'todo'
          return (
            <li
              key={step.key}
              className={cn(
                'flex items-center gap-1.5 text-[12px]',
                state === 'done' && 'text-accent',
                state === 'active' && 'font-medium text-text-primary',
                state === 'todo' && 'text-text-muted'
              )}
            >
              {state === 'done' ? (
                <CheckCircle2 size={11} />
              ) : state === 'active' ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Circle size={11} />
              )}
              {step.label}
            </li>
          )
        })}
      </ol>

      {phase === 'resolving' && total > 0 && (
        <div className="mb-2">
          <div className="mb-1 flex items-center justify-between text-[11px] text-text-muted">
            <span>
              <span className="font-mono text-text-primary">{done}</span> of{' '}
              <span className="font-mono">{total}</span> repositories cloned
              {failed > 0 && <span className="ml-1 text-amber-700">· {failed} failed</span>}
            </span>
            <span className="font-mono">{Math.round((done / total) * 100)}%</span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-border">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-500"
              style={{ width: `${Math.min(100, (done / total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-text-muted">
        {progress.modules_found != null && (
          <span><span className="font-mono text-text-primary">{progress.modules_found}</span> modules</span>
        )}
        {progress.applications_found != null && (
          <span><span className="font-mono text-text-primary">{progress.applications_found}</span> applications</span>
        )}
        {progress.entities_written != null && (
          <span><span className="font-mono text-text-primary">{progress.entities_written}</span> entities</span>
        )}
        {progress.relationships_written != null && (
          <span><span className="font-mono text-text-primary">{progress.relationships_written}</span> relationships</span>
        )}
      </div>
    </div>
  )
}
