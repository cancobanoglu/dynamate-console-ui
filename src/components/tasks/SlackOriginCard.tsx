import { useState } from 'react'
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react'
import { useT } from '../../i18n/context'
import { IntakeDecisionBadge } from '../../pages/tasks/IntakeDecisionBadge'
import type { TaskExternalRefSlack } from '../../types'

/** Where in Slack a task came from and how it found its project. */
export function SlackOriginCard({ slack }: { slack: TaskExternalRefSlack }) {
  const t = useT()
  const [expanded, setExpanded] = useState(false)
  const decision = slack.intake_decision
  const channel = slack.channel_name ?? slack.channel_id

  return (
    <div className="card space-y-3">
      <p className="text-[14px] font-semibold text-text-primary">{t('task.slack.title')}</p>

      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        {channel && (
          <>
            <span className="text-text-secondary">{t('task.slack.channel')}</span>
            <span className="flex items-center gap-1 text-text-primary">
              {channel}
              {slack.permalink && (
                <a
                  href={slack.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t('task.slack.open')}
                  title={t('task.slack.open')}
                >
                  <ExternalLink size={12} />
                </a>
              )}
            </span>
          </>
        )}
        {slack.user_name && (
          <>
            <span className="text-text-secondary">{t('task.slack.user')}</span>
            <span className="text-text-primary">@{slack.user_name}</span>
          </>
        )}
      </div>

      {decision && (
        <div className="space-y-1">
          <p className="form-label">{t('task.slack.decision')}</p>
          <IntakeDecisionBadge decision={decision} />
          {decision.reasoning && <p className="text-[12.5px] text-text-secondary">{decision.reasoning}</p>}
        </div>
      )}

      {slack.raw_text && (
        <div>
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
            className="flex items-center gap-1 text-[12.5px] text-text-secondary hover:text-text-primary"
          >
            {t('task.slack.message')}
            {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          {expanded && (
            <pre className="mt-1.5 max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-[6px] border border-border bg-bg p-2 text-[12px] text-text-secondary">
              {slack.raw_text}
            </pre>
          )}
        </div>
      )}
    </div>
  )
}
