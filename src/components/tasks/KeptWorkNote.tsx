import { FolderClock } from 'lucide-react'
import { useLanguage, useT } from '../../i18n/context'
import { longDate } from '../../lib/utils'
import type { KeptWork } from '../../types'

/** Where the agent's files still are, when they got neither to the server nor, as a whole, to the task. */
export function KeptWorkNote({ kept }: { kept: KeptWork }) {
  const t = useT()
  const { language } = useLanguage()
  return (
    <section className="note note-warning">
      <FolderClock size={18} className="mt-[3px] flex-shrink-0" />
      <div className="min-w-0">
        <p>{t('task.kept')}</p>
        <p className="my-1 break-all font-mono text-sm">{kept.folder}</p>
        <p>{t('task.kept.until', { date: longDate(kept.until, language) })}</p>
      </div>
    </section>
  )
}
