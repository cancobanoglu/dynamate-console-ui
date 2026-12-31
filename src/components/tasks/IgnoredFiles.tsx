import { useId } from 'react'
import { useT } from '../../i18n/context'
import type { IgnoredNames } from '../../types'
import { TabSection } from '../ui/TabSection'

/**
 * What the run left in its folder and the repository keeps out. Plain information, no warning:
 * every build leaves such files, but now and then one of them was meant to be delivered.
 */
export function IgnoredFiles({ ignored }: { ignored: IgnoredNames }) {
  const t = useT()
  const why = useId()
  return (
    <TabSection title={t('task.changes.ignored')}>
      <p id={why} className="text-sm text-text-secondary">
        {t('task.changes.ignored.why')}
      </p>
      <ul aria-label={t('task.changes.ignored')} aria-describedby={why} className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
        {ignored.names.map(({ name, count }) => (
          <li key={name} className="break-all font-mono text-sm text-text-primary">
            {name}
            {count > 1 && <span className="text-text-secondary"> ({count})</span>}
          </li>
        ))}
      </ul>
      {ignored.more > 0 && (
        <p className="mt-1 text-sm text-text-secondary">{t('task.changes.ignored.more', { n: ignored.more })}</p>
      )}
    </TabSection>
  )
}
