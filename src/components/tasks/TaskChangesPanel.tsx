import { useMemo, useState } from 'react'
import { ChevronsLeft, ChevronsRight, FileDiff, X } from 'lucide-react'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { TaskChanges } from '../../types'

/**
 * The run's diff, readable like a git platform's file view.
 *
 * Opens as a right slide-over that can widen to most of the screen — the
 * request behind it was literal: "I want to see added/removed lines as if I
 * were looking at the provider". The diff is parsed per file so each one
 * collapses on its own; a 40-file change must not arrive as one wall.
 */

interface DiffFile {
  path: string
  added: number
  removed: number
  lines: string[]
}

function parseDiff(diff: string): DiffFile[] {
  const files: DiffFile[] = []
  let current: DiffFile | null = null
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      if (current) files.push(current)
      const match = / b\/(.+)$/.exec(line)
      current = { path: match?.[1] ?? line.slice(11), added: 0, removed: 0, lines: [] }
      continue
    }
    if (!current) continue
    current.lines.push(line)
    if (line.startsWith('+') && !line.startsWith('+++')) current.added += 1
    else if (line.startsWith('-') && !line.startsWith('---')) current.removed += 1
  }
  if (current) files.push(current)
  return files
}

function lineClass(line: string): string {
  if (line.startsWith('+') && !line.startsWith('+++'))
    return 'bg-green-50 text-green-900 dark:bg-green-950/40 dark:text-green-200'
  if (line.startsWith('-') && !line.startsWith('---'))
    return 'bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200'
  if (line.startsWith('@@')) return 'bg-accent-light text-accent'
  if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('index '))
    return 'text-text-muted'
  return 'text-text-secondary'
}

export function TaskChangesPanel({ changes }: { changes: TaskChanges }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [wide, setWide] = useState(false)
  const files = useMemo(() => parseDiff(changes.diff), [changes.diff])

  return (
    <>
      <button className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
        <FileDiff size={12} />
        {t('task.changes.button', { n: String(files.length) })}
      </button>

      {open && (
        <div
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex flex-col border-l border-border bg-surface shadow-2xl transition-[width]',
            wide ? 'w-[82vw]' : 'w-[560px] max-w-[95vw]'
          )}
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <FileDiff size={14} className="text-accent" />
            <span className="text-[13px] font-semibold text-text-primary">
              {t('task.changes.title')}
            </span>
            <span className="text-[11.5px] text-text-muted">
              {t('task.changes.vsBase', { base: changes.base })}
            </span>
            <button
              className="ml-auto rounded p-1 text-text-muted hover:bg-surface-muted"
              onClick={() => setWide((value) => !value)}
              title={wide ? 'daralt' : 'genişlet'}
            >
              {wide ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
            </button>
            <button
              className="rounded p-1 text-text-muted hover:bg-surface-muted"
              onClick={() => setOpen(false)}
            >
              <X size={14} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-2">
            {changes.truncated && (
              <p className="mb-2 rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11.5px] text-amber-800">
                {t('task.changes.truncated')}
              </p>
            )}
            {files.map((file) => (
              <details key={file.path} open={files.length <= 6} className="mb-2">
                <summary className="flex cursor-pointer items-center gap-2 rounded border border-border bg-bg px-2.5 py-1.5 text-[12px]">
                  <span className="min-w-0 flex-1 truncate font-mono text-text-primary">
                    {file.path}
                  </span>
                  <span className="font-mono text-[11px] text-green-700">+{file.added}</span>
                  <span className="font-mono text-[11px] text-red-700">−{file.removed}</span>
                </summary>
                <div className="mt-1 overflow-x-auto rounded border border-border">
                  <pre className="min-w-max text-[11px] leading-[1.45]">
                    {file.lines.map((line, index) => (
                      <div key={index} className={cn('px-2 whitespace-pre', lineClass(line))}>
                        {line || ' '}
                      </div>
                    ))}
                  </pre>
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
