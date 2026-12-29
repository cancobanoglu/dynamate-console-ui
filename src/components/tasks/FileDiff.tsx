import { ChevronDown, ChevronRight } from 'lucide-react'
import type { ChangedFile, DiffHunk, DiffLine } from '../../domain/unifiedDiff'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import { ChangeCounts } from './ChangeCounts'

interface FileDiffProps {
  file: ChangedFile
  open: boolean
  onToggle: () => void
}

const SIGNS: Record<DiffLine['kind'], string> = { added: '+', removed: '−', context: ' ' }

const LINE_CLASSES: Record<DiffLine['kind'], string> = {
  added: 'bg-green-50 text-green-950 dark:bg-green-950/40 dark:text-green-100',
  removed: 'bg-red-50 text-red-950 dark:bg-red-950/40 dark:text-red-100',
  context: 'text-text-secondary',
}

/** One changed file, read like a git platform's file view. */
export function FileDiff({ file, open, onToggle }: FileDiffProps) {
  const t = useT()
  const lineCount = file.hunks.reduce((sum, hunk) => sum + hunk.lines.length, 0)

  return (
    <section
      aria-label={file.path}
      className="scroll-mt-2 overflow-hidden rounded-[10px] border border-border bg-surface"
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center gap-2 bg-surface-muted px-3 py-2 text-left"
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <span className="min-w-0 flex-1 break-all font-mono text-[12.5px] text-text-primary">{file.path}</span>
        {file.change !== 'modified' && (
          <span className="flex-shrink-0 text-[11.5px] text-text-secondary">{t(`task.changes.kind.${file.change}`)}</span>
        )}
        <ChangeCounts added={file.added} removed={file.removed} />
      </button>

      {file.previousPath && <Remark>{t('task.changes.movedFrom', { path: file.previousPath })}</Remark>}
      {file.binary && <Remark>{t('task.changes.binary')}</Remark>}
      {file.permissions && <Remark>{t('task.changes.permissions', file.permissions)}</Remark>}
      {!file.binary && !file.permissions && lineCount === 0 && <Remark>{t('task.changes.noLines')}</Remark>}

      {lineCount > 0 && !open && (
        <div className="border-t border-border px-3 py-2">
          <button type="button" className="text-[12.5px] font-medium text-text-primary underline" onClick={onToggle}>
            {t('task.changes.showLines', { n: lineCount })}
          </button>
        </div>
      )}
      {lineCount > 0 && open && (
        <div className="overflow-x-auto border-t border-border">
          <div className="min-w-max font-mono text-[12px] leading-[1.6] [font-variant-ligatures:none]">
            {file.hunks.map((hunk, index) => (
              <Hunk key={index} hunk={hunk} />
            ))}
          </div>
        </div>
      )}
      {file.cutOff && <Remark>{t('task.changes.cutOff')}</Remark>}
    </section>
  )
}

function Hunk({ hunk }: { hunk: DiffHunk }) {
  const t = useT()
  return (
    <>
      <div className="flex bg-bg text-[11.5px] text-text-secondary">
        <span className="w-[7.5rem] flex-shrink-0 select-none border-r border-border px-2 text-right">⋯</span>
        <span className="whitespace-pre px-3">{hunk.section || ' '}</span>
      </div>
      {hunk.lines.map((line, index) => (
        <div key={index} data-line={line.kind} className={cn('flex', LINE_CLASSES[line.kind])}>
          <LineNumber value={line.oldNumber} />
          <LineNumber value={line.newNumber} />
          <span className="w-5 flex-shrink-0 select-none text-center">{SIGNS[line.kind]}</span>
          <span className="whitespace-pre pr-4">{line.text}</span>
          {line.unterminated && (
            <span className="select-none pr-4 italic text-text-secondary">{t('task.changes.unterminated')}</span>
          )}
        </div>
      ))}
    </>
  )
}

function LineNumber({ value }: { value: number | null }) {
  return (
    <span className="w-[3.75rem] flex-shrink-0 select-none border-r border-border px-2 text-right tabular-nums text-text-secondary">
      {value}
    </span>
  )
}

function Remark({ children }: { children: React.ReactNode }) {
  return <p className="border-t border-border px-3 py-2 text-[12.5px] text-text-secondary">{children}</p>
}
