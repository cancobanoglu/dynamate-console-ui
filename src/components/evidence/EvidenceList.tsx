import { EvidenceBadge } from './EvidenceBadge'
import type { EvidenceItem } from '../../types'

export function EvidenceList({ items }: { items?: EvidenceItem[] | Array<Record<string, unknown>> }) {
  const evidence = (items ?? []) as EvidenceItem[]
  if (evidence.length === 0) {
    return <p className="text-[12px] text-text-muted">No evidence attached.</p>
  }
  return (
    <ul className="space-y-2">
      {evidence.map((item, index) => (
        <li key={item.id || index} className="rounded-lg border border-border bg-bg/60 px-3 py-2">
          <div className="mb-1 flex items-center gap-2">
            <EvidenceBadge value={(item.class || item.class_ || 'FACT') as string} />
            {item.citation && (
              <code className="truncate text-[11px] text-text-secondary">{item.citation}</code>
            )}
          </div>
          {item.excerpt && <p className="text-[12px] text-text-secondary">{item.excerpt}</p>}
          {item.path && !item.citation && (
            <p className="text-[11px] font-mono text-text-muted">{item.path}</p>
          )}
        </li>
      ))}
    </ul>
  )
}
