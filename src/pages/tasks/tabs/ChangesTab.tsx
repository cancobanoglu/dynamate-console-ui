import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, FileDiff as FileDiffIcon } from 'lucide-react'
import { ChangeCounts } from '../../../components/tasks/ChangeCounts'
import { FileDiff } from '../../../components/tasks/FileDiff'
import { NoChangesReason } from '../../../components/tasks/NoChangesReason'
import { outcomeOf, type TaskOutcome } from '../../../domain/taskOutcome'
import { changesOf, type ChangedFile } from '../../../domain/unifiedDiff'
import { useLanguage, useT } from '../../../i18n/context'
import { cn, longDate } from '../../../lib/utils'
import type { Task, TaskChanges } from '../../../types'

interface ChangesTabProps {
  task: Task
  /** The file the reader came for. */
  selectedPath: string | null
  onSelect: (path: string) => void
}

/** A change longer than this is folded, so one generated file does not bury the others. */
const FOLDED_FROM_LINES = 400

/** What the run changed, file by file, against the branch it started from. */
export function ChangesTab({ task, selectedPath, onSelect }: ChangesTabProps) {
  const t = useT()
  const { changes, branch, kept } = outcomeOf(task)
  if (changes) {
    return <Changes changes={changes} branch={branch} kept={kept} selectedPath={selectedPath} onSelect={onSelect} />
  }
  return (
    <div className="card flex flex-col items-center py-14 text-center">
      <FileDiffIcon size={22} className="mb-3 text-text-muted" />
      <p className="font-display text-lg font-bold text-text-primary">{t('task.changes.none')}</p>
      <p className="mt-1 max-w-[46ch] text-text-secondary">
        <NoChangesReason task={task} />
      </p>
    </div>
  )
}

interface ChangesProps extends Omit<ChangesTabProps, 'task'>, Pick<TaskOutcome, 'branch' | 'kept'> {
  changes: TaskChanges
}

function Changes({ changes, branch, kept, selectedPath, onSelect }: ChangesProps) {
  const t = useT()
  const { files, totals } = useMemo(() => changesOf(changes), [changes])
  /** Files the reader opened (true) or folded away (false) themself. */
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const sections = useRef<Record<string, HTMLDivElement | null>>({})

  const isOpen = (file: ChangedFile) =>
    chosen[file.path] ?? (file.path === selectedPath || file.added + file.removed < FOLDED_FROM_LINES)
  const goTo = (path: string) => sections.current[path]?.firstElementChild?.scrollIntoView({ block: 'start' })

  useEffect(() => {
    if (selectedPath) goTo(selectedPath)
  }, [selectedPath])

  const pick = (path: string) => {
    setChosen((known) => ({ ...known, [path]: true }))
    onSelect(path)
    goTo(path)
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-base">
        <span className="font-bold text-text-primary">
          {totals.files === 1 ? t('task.changes.oneFile') : t('task.changes.files', { n: totals.files })}
        </span>
        <ChangeCounts added={totals.added} removed={totals.removed} />
        <span className="text-text-secondary">{t('task.changes.vsBase', { base: changes.base })}</span>
      </div>

      {changes.truncated && (
        <p className="note note-warning">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <span className="min-w-0 break-words">
            {t('task.changes.truncated', { shown: files.length, all: totals.files })}{' '}
            <WhereTheRestIs branch={branch} kept={kept} />
          </span>
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 lg:flex-row">
        <nav
          aria-label={t('task.changes.title')}
          className="max-h-40 flex-shrink-0 overflow-y-auto rounded-[10px] border border-border bg-surface p-1.5 lg:max-h-full lg:w-72 lg:self-start"
        >
          {files.map((file, index) => (
            <FileEntry key={index} file={file} selected={file.path === selectedPath} onPick={() => pick(file.path)} />
          ))}
        </nav>
        <div className="min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto">
          {files.map((file, index) => (
            <div key={index} ref={(element) => void (sections.current[file.path] = element)}>
              <FileDiff
                file={file}
                open={isOpen(file)}
                onToggle={() => setChosen((known) => ({ ...known, [file.path]: !isOpen(file) }))}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function WhereTheRestIs({ branch, kept }: Pick<TaskOutcome, 'branch' | 'kept'>) {
  const t = useT()
  const { language } = useLanguage()
  if (branch) return t('task.changes.truncated.onBranch')
  if (!kept) return t('task.changes.truncated.nowhere')
  return t('task.changes.truncated.inFolder', { folder: kept.folder, date: longDate(kept.until, language) })
}

function FileEntry({ file, selected, onPick }: { file: ChangedFile; selected: boolean; onPick: () => void }) {
  const cut = file.path.lastIndexOf('/') + 1
  return (
    <button
      type="button"
      title={file.path}
      aria-current={selected || undefined}
      onClick={onPick}
      className={cn(
        'flex w-full items-center gap-2 rounded-[6px] px-2 py-1.5 text-left hover:bg-surface-muted',
        selected && 'bg-surface-muted'
      )}
    >
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block truncate text-base text-text-primary',
            selected ? 'font-bold' : 'font-medium',
            file.change === 'deleted' && 'line-through'
          )}
        >
          {file.path.slice(cut)}
        </span>
        {cut > 0 && <span className="block truncate text-xs text-text-secondary">{file.path.slice(0, cut - 1)}</span>}
      </span>
      <ChangeCounts added={file.added} removed={file.removed} />
    </button>
  )
}
