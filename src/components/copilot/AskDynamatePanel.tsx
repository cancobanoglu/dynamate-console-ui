import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ExternalLink, Radar, Sparkles, Trash2, X } from 'lucide-react'
import { copilotApi } from '../../lib/api'
import { useAskAnchor, type AskAnchor } from './askAnchorContext'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { useT } from '../../i18n/context'
import { cn } from '../../lib/utils'
import type { CopilotAnswer, CopilotCitation, CopilotThreadMessage } from '../../types'

/**
 * A card that floats over the page, not a drawer that pushes it aside.
 *
 * As a drawer this cost every screen behind it 400px and reflowed the content
 * the question was about — asking "what does this table say" moved the table.
 * Floating, the page stays exactly where it was, which is the whole point of
 * being able to ask about what you are looking at.
 */
export const ASK_PANEL_WIDTH_PX = 400

type CopilotMessage = CopilotThreadMessage

const SNAPSHOT_LABELS = {
  completed: { key: 'ask.snapshot.fresh', title: 'ask.snapshot.fresh.title', className: 'border-green-200 bg-green-50 text-green-700' },
  fresh: { key: 'ask.snapshot.fresh', title: 'ask.snapshot.fresh.title', className: 'border-green-200 bg-green-50 text-green-700' },
  running: { key: 'ask.snapshot.scanning', title: 'ask.snapshot.fresh.title', className: 'border-accent/30 bg-accent-light text-accent' },
  queued: { key: 'ask.snapshot.queued', title: 'ask.snapshot.fresh.title', className: 'border-accent/30 bg-accent-light text-accent' },
  stale: { key: 'ask.snapshot.stale', title: 'ask.snapshot.stale.title', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  failed: { key: 'ask.snapshot.failed', title: 'ask.snapshot.stale.title', className: 'border-red-200 bg-red-50 text-red-700' },
  never_scanned: { key: 'ask.snapshot.never', title: 'ask.snapshot.never.title', className: 'border-border bg-surface-muted text-text-muted' },
} as const

export interface AskDynamatePanelProps {
  projectId: string
  projectName: string
  snapshotStatus?: string
  /** Only pass these where the screen is not inside an AskAnchorProvider. */
  scopeType?: AskAnchor['kind']
  scopeId?: string
  open: boolean
  onClose: () => void
}

/** What is worth asking about each kind of thing, once one is in view. */
const SUGGESTIONS: Record<string, (label?: string) => string[]> = {
  service: (name) => [
    `Who calls ${name}?`,
    `Which version of ${name} is in each environment?`,
    `What breaks if I change ${name}?`,
  ],
  environment: (name) => [
    `What is running in ${name}?`,
    `Is ${name} running code we have analysed?`,
    `Which BOM versions are in ${name}?`,
  ],
  release: () => ['Is this candidate ready?', 'What is the risk?', 'Show the release diff'],
  change_set: (name) => [
    `What does ${name} touch?`,
    `In what order should these repositories be changed?`,
    `Which pull requests belong to ${name}?`,
  ],
  repository: (name) => [
    `What does ${name} build?`,
    `Who depends on ${name}?`,
    `Is ${name} deployed anywhere?`,
  ],
  project: () => [
    'What is inconsistent in this system?',
    'What is running in test?',
    'What changes are in flight?',
  ],
}

//: Where the panel can be dragged to. Narrower than this and a table is
//: unreadable; wider and it covers the screen it is meant to be asked about.
const MIN_WIDTH = 320
const MAX_WIDTH = 900
const WIDTH_KEY = 'ask-panel-width'

export function AskDynamatePanel({
  projectId,
  projectName,
  snapshotStatus = 'never_scanned',
  scopeType: scopeTypeProp,
  scopeId: scopeIdProp,
  open,
  onClose,
}: AskDynamatePanelProps) {
  // Answers here are tables as often as prose, and 400px is not a table. The
  // width is dragged from the left edge and remembered, because a person who
  // widened it once meant it.
  const [width, setWidth] = useState(() => {
    const stored = Number(localStorage.getItem(WIDTH_KEY))
    return stored >= MIN_WIDTH && stored <= MAX_WIDTH ? stored : ASK_PANEL_WIDTH_PX
  })
  const dragging = useRef(false)

  useEffect(() => {
    function onMove(event: MouseEvent) {
      if (!dragging.current) return
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - event.clientX - 20))
      setWidth(next)
    }
    function onUp() {
      if (!dragging.current) return
      dragging.current = false
      document.body.style.userSelect = ''
      localStorage.setItem(WIDTH_KEY, String(width))
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [width])

  // What the screen behind the panel is showing, unless a caller states it.
  const anchor = useAskAnchor()
  const scopeType = scopeTypeProp ?? anchor.kind
  const scopeId = scopeIdProp ?? (scopeTypeProp ? undefined : anchor.id)
  const scopeLabel = scopeIdProp ?? (scopeTypeProp ? undefined : anchor.label)
  const t = useT()
  const [question, setQuestion] = useState('')
  const [conversationId, setConversationId] = useState<string>()
  const [messages, setMessages] = useState<CopilotMessage[]>([])
  const [latest, setLatest] = useState<CopilotAnswer>()
  //: The turn in flight: what was asked, what has been said so far, and which
  //: tools have been reached for. Held apart from `messages`, which only ever
  //: holds turns the server has committed.
  const [pending, setPending] = useState<{
    question: string
    answer: string
    activity: string[]
  } | null>(null)
  const threadEnd = useRef<HTMLDivElement>(null)

  const citations = latest?.citations ?? []
  const unanswered = latest?.unanswered ?? []
  const followups = latest?.followups ?? []

  useEffect(() => {
    threadEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, open, pending?.answer, pending?.activity.length])

  const ask = useMutation({
    mutationFn: async (text: string) => {
      // Cleared here rather than on success: the thread shows the question the
      // moment it is asked, and leaving it in the box reads like nothing
      // happened.
      setQuestion('')
      setPending({ question: text, answer: '', activity: [] })
      await copilotApi.askStream(
        projectId,
        {
          question: text,
          conversation_id: conversationId,
          scope_type: scopeType,
          scope_id: scopeId,
        },
        (event) => {
          switch (event.type) {
            case 'context':
              setPending((p) => p && { ...p, activity: [...p.activity, `Reading ${event.title}`] })
              break
            case 'tool':
              setPending((p) => p && { ...p, activity: [...p.activity, event.name] })
              break
            case 'answer_delta':
              setPending((p) => p && { ...p, answer: p.answer + event.text })
              break
            case 'done':
              setConversationId(event.conversation_id)
              setMessages(event.messages ?? [])
              setLatest(event)
              setPending(null)
              break
            case 'degraded':
              setPending((p) => p && { ...p, activity: [...p.activity, 'model unavailable'] })
              break
            case 'error':
              setPending(null)
              toast.error(event.message)
              break
          }
        }
      )
    },
    // A stream that dies mid-answer leaves the partial text on screen with
    // nothing to say why, so it is cleared and the failure is stated.
    onError: () => {
      setPending(null)
      toast.error(t('ask.failed'))
    },
  })

  const scanned = snapshotStatus === 'completed' || snapshotStatus === 'fresh' || snapshotStatus === 'stale'
  const prompts = useMemo(
    () =>
      SUGGESTIONS[scopeType]?.(scopeLabel) ??
      ['What is in this system?', 'What is inconsistent here?', 'What is running in test?'],
    [scopeType, scopeLabel]
  )

  function submit(text = question) {
    const trimmed = text.trim()
    if (!trimmed || ask.isPending) return
    ask.mutate(trimmed)
  }

  function clearThread() {
    setConversationId(undefined)
    setMessages([])
    setLatest(undefined)
    setQuestion('')
  }

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const snapshotMeta =
    SNAPSHOT_LABELS[snapshotStatus as keyof typeof SNAPSHOT_LABELS] ??
    SNAPSHOT_LABELS.never_scanned

  return createPortal(
    <>
      {/* Only on small screens, where a floating card cannot avoid covering the
          page anyway. On desktop there is deliberately no scrim: the page stays
          live so you can scroll to the thing you are asking about. */}
      <button
        type="button"
        aria-label={t('ask.close')}
        onClick={onClose}
        className="fixed inset-0 z-30 bg-[#0F0F0E]/40 backdrop-blur-[1px] sm:hidden"
      />
      <aside
        className={cn(
          'fixed z-40 flex flex-col overflow-hidden bg-surface',
          // Phone: a sheet from the bottom, rounded at the top only.
          'inset-x-0 bottom-0 top-14 rounded-t-2xl border border-border shadow-2xl',
          // Anywhere with room: a card sitting above the page, clear of every
          // edge. Pinned top and bottom rather than given a height, so a taller
          // window grows the thread upward instead of leaving the space empty —
          // this is a conversation, and the part worth more room is the history.
          'sm:inset-x-auto sm:right-5 sm:bottom-5 sm:top-24 sm:rounded-2xl'
        )}
        style={{ width: `min(${width}px, calc(100vw - 2.5rem))` }}
        aria-label="Ask Dynamate"
      >
        {/* Drag from the left edge. Hidden on phones, where the sheet is the
            full width already and there is nothing to trade. */}
        <div
          role="separator"
          aria-label={t('ask.resize')}
          aria-orientation="vertical"
          onMouseDown={() => {
            dragging.current = true
            // Otherwise the drag selects the thread text it passes over.
            document.body.style.userSelect = 'none'
          }}
          className="absolute inset-y-0 left-0 z-10 hidden w-1.5 cursor-col-resize hover:bg-accent/30 sm:block"
        />
        <header className="flex-shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-accent">
              <Sparkles size={14} />
              <p className="text-[13px] font-semibold text-text-primary">{t('ask.title')}</p>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-text-secondary">{projectName}</p>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearThread}
                title={t('ask.newThread')}
              >
                <Trash2 size={12} />
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close Ask Dynamate">
              <X size={13} />
            </button>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium',
              snapshotMeta.className
            )}
          >
            <Radar size={10} />
            {t(snapshotMeta.key)}
          </span>
          <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[10px] font-medium text-text-muted">
            {t('ask.mutateBlocked')}
          </span>
          {scopeType !== 'project' && scopeLabel && (
            <span
              className="max-w-[190px] truncate rounded-full border border-accent/30 bg-accent-light px-2 py-0.5 text-[10px] font-medium text-accent"
              title={`Answers start from the known facts about this ${scopeType.replace('_', ' ')}`}
            >
              {scopeType.replace('_', ' ')} · {scopeLabel}
            </span>
          )}
        </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        {!scanned && scopeType === 'project' && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-800">
            Answers come from the published system snapshot. Scan this project first, or questions will
            return “no inferred production state”.
            <Link to={`/projects/${projectId}/system`} className="mt-1 block font-medium underline">
              Open System Map
            </Link>
          </div>
        )}

        {messages.length === 0 && !pending ? (
          <div className="space-y-2">
            <p className="text-[12px] text-text-muted">
              {t('ask.intro')}
            </p>
            <div className="flex flex-col gap-1.5">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="rounded-lg border border-border bg-bg/60 px-3 py-2 text-left text-[12px] text-text-secondary hover:border-accent/40 hover:text-text-primary"
                  onClick={() => submit(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((message, index) => (
              <ThreadMessage key={`${message.role}-${index}`} message={message} />
            ))}
            {pending && <PendingTurn turn={pending} />}
            {latest?.degraded_reason && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11.5px] text-amber-900">
                <p className="mb-0.5 font-semibold">{t('ask.answeredWithoutModel')}</p>
                {latest.degraded_reason}
              </div>
            )}
            {unanswered.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                <p className="mb-1 font-semibold">{t('ask.notCovered')}</p>
                <ul className="list-disc space-y-1 pl-4">
                  {unanswered.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            )}

            {citations.length > 0 && <CitationList citations={citations} />}

            {followups.length > 0 && !ask.isPending && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-text-muted">{t('ask.askNext')}</p>
                {followups.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="block w-full rounded-lg border border-border bg-bg/60 px-3 py-2 text-left text-[12px] text-text-secondary hover:border-accent/40 hover:text-text-primary"
                    onClick={() => submit(item)}
                  >
                    {item}
                  </button>
                ))}
              </div>
            )}
            <div ref={threadEnd} />
          </div>
        )}
        </div>

        <form
          className="flex-shrink-0 border-t border-border p-3"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <div className="flex gap-2">
            <input
              className="input"
              placeholder={
                scopeType === 'release' ? 'Is this candidate ready?' : 'Who uses common-lib?'
              }
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              disabled={ask.isPending}
            />
            <button className="btn btn-primary" type="submit" disabled={!question.trim() || ask.isPending}>
              {ask.isPending ? '…' : t('ask.send')}
            </button>
          </div>
        </form>
      </aside>
    </>,
    document.body
  )
}

function ThreadMessage({ message }: { message: CopilotMessage }) {
  const facts = Array.isArray(message.facts) ? message.facts : []
  const assessments = Array.isArray(message.assessments) ? message.assessments : []
  const isUser = message.role === 'user'
  const degraded = message.meta?.degraded === true

  const t = useT()
  return (
    <div className={cn('rounded-lg px-3 py-2 text-[13px]', isUser ? 'bg-accent-light/60 text-text-primary' : 'border border-border bg-bg/50')}>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
        {isUser ? t('ask.you') : 'Dynamate'}
      </p>
      <Answer text={message.content} />

      {!isUser && (facts.length > 0 || assessments.length > 0 || degraded) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {facts.some((item) => evidenceClass(item) === 'FACT') && <EvidenceBadge value="FACT" />}
          {facts.some((item) => evidenceClass(item) === 'POLICY') && <EvidenceBadge value="POLICY" />}
          {assessments.length > 0 && <EvidenceBadge value="AI_ASSESSMENT" />}
          {degraded && (
            <span
              className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-text-muted"
              title={t('ask.limitedMode.title')}
            >
              {t('ask.limitedMode')}
            </span>
          )}
        </div>
      )}

      {!isUser && facts.length > 0 && (
        <ul className="mt-2 space-y-1 border-t border-border pt-2 text-[11px] text-text-secondary">
          {facts.map((fact, index) => (
            <li key={`${fact.statement}-${index}`} className="flex gap-1.5">
              <span className="mt-px text-emerald-600">•</span>
              <span>
                {fact.statement}
                {fact.source_tool && (
                  <code className="ml-1 rounded bg-surface-muted px-1 text-[10px] text-text-muted">
                    {fact.source_tool}
                  </code>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {!isUser && assessments.length > 0 && (
        <ul className="mt-2 space-y-1.5 border-t border-border pt-2 text-[11px] text-text-secondary">
          {assessments.map((item, index) => (
            <li key={`${item.statement}-${index}`} className="flex items-start gap-1.5">
              <ConfidenceBadge value={item.confidence} />
              <span className="min-w-0 flex-1">{item.statement}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * The turn being answered right now.
 *
 * A question used to sit in silence for up to a minute while the loop ran
 * several tool turns — long enough that people assume it has broken. Naming the
 * tool being reached for is also the honest thing to show: it says the answer is
 * being read out of the system rather than recalled.
 */
function PendingTurn({
  turn,
}: {
  turn: { question: string; answer: string; activity: string[] }
}) {
  const t = useT()
  return (
    <div className="space-y-2">
      <div className="ml-auto w-fit max-w-[85%] rounded-lg bg-accent-light px-3 py-2 text-[12.5px] text-text-primary">
        {turn.question}
      </div>
      {turn.activity.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {turn.activity.map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="rounded-full border border-border bg-bg px-2 py-0.5 font-mono text-[10px] text-text-muted"
            >
              {item}
            </span>
          ))}
        </div>
      )}
      {turn.answer ? (
        <div>
          <Answer text={turn.answer} />
          <span className="ml-0.5 inline-block h-3 w-[2px] animate-pulse bg-accent align-middle" />
        </div>
      ) : (
        <p className="text-[12px] text-text-muted">
          {turn.activity.length > 0 ? t('ask.reading') : t('ask.thinking')}
        </p>
      )}
    </div>
  )
}

/**
 * The answer, rendered as the markdown it is.
 *
 * The prompt asks the model for `answer_markdown` and the panel was printing it
 * in a `<pre>`, so every table came out as rows of pipes and every list as
 * literal hyphens. GFM is on because tables are the shape most of these answers
 * want — "which version of each service is in test" is a table or it is a wall.
 *
 * Styled here rather than by a prose plugin: this is a 400px column, so the
 * defaults are too large and a table has to be allowed to scroll on its own
 * rather than widen the panel.
 */
function Answer({ text }: { text: string }) {
  return (
    <div className="text-[12.5px] leading-relaxed text-text-primary [&>*:first-child]:mt-0 [&>*:last-child]:mb-0">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p className="my-1.5">{children}</p>,
          ul: ({ children }) => <ul className="my-1.5 list-disc space-y-0.5 pl-4">{children}</ul>,
          ol: ({ children }) => <ol className="my-1.5 list-decimal space-y-0.5 pl-4">{children}</ol>,
          li: ({ children }) => <li className="marker:text-text-muted">{children}</li>,
          h1: ({ children }) => <h4 className="mb-1 mt-3 text-[13px] font-semibold">{children}</h4>,
          h2: ({ children }) => <h4 className="mb-1 mt-3 text-[13px] font-semibold">{children}</h4>,
          h3: ({ children }) => <h4 className="mb-1 mt-3 text-[13px] font-semibold">{children}</h4>,
          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
          code: ({ children }) => (
            <code className="rounded bg-surface-muted px-1 py-px font-mono text-[11px]">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="my-1.5 overflow-x-auto rounded border border-border bg-surface-muted p-2 font-mono text-[11px]">
              {children}
            </pre>
          ),
          // The panel is narrow and fixed; a wide table scrolls inside itself
          // instead of pushing the whole thread sideways.
          table: ({ children }) => (
            <div className="my-2 overflow-x-auto">
              <table className="w-full border-collapse text-[11.5px]">{children}</table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b border-border px-1.5 py-1 text-left font-semibold text-text-secondary">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border/60 px-1.5 py-1 align-top">{children}</td>
          ),
          a: ({ href, children }) => (
            <a href={href} className="text-accent underline" target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          hr: () => <hr className="my-2 border-border" />,
          blockquote: ({ children }) => (
            <blockquote className="my-1.5 border-l-2 border-border pl-2 text-text-secondary">
              {children}
            </blockquote>
          ),
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  )
}

/**
 * How sure the model says it is, as a mark rather than a parenthesis.
 *
 * The number was arriving as "(93% confidence)" inside the sentence, where it
 * read as part of the claim instead of a qualifier on it — and at that size,
 * skimmed past entirely. An assessment differs from a fact precisely in having
 * one, so it belongs where the eye lands first.
 *
 * The bands are labelled, not just coloured: 93% and 41% are different kinds of
 * statement, and someone deciding whether to act on one should not have to
 * compare shades to find out which they are holding.
 */
function ConfidenceBadge({ value }: { value?: number | null }) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    // No number offered is its own answer, and quietly showing nothing would
    // make an unqualified guess look like a measured one.
    return (
      <span
        className="mt-px flex-shrink-0 rounded border border-border bg-surface-muted px-1 py-px font-mono text-[9.5px] text-text-muted"
        title="The model gave no confidence for this assessment"
      >
        ?
      </span>
    )
  }
  const percent = Math.round((value > 1 ? value / 100 : value) * 100)
  const band =
    percent >= 80
      ? { label: 'high', className: 'border-violet-300 bg-violet-50 text-violet-700' }
      : percent >= 50
        ? { label: 'moderate', className: 'border-violet-200 bg-violet-50/60 text-violet-600' }
        : { label: 'low', className: 'border-border bg-surface-muted text-text-muted' }
  return (
    <span
      className={cn(
        'mt-px flex-shrink-0 rounded border px-1 py-px font-mono text-[9.5px] font-medium tabular-nums',
        band.className
      )}
      title={`The model's own confidence in this assessment: ${percent}% (${band.label})`}
    >
      {percent}%
    </span>
  )
}

/** Each citation is a SystemEvidence row: a file, a line range, and a commit SHA. */
function CitationList({ citations }: { citations: CopilotCitation[] }) {
  const t = useT()
  return (
    <details className="rounded-lg border border-border bg-bg/40 px-3 py-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-text-muted">
        {t('ask.evidence', { count: citations.length })}
      </summary>
      <ul className="mt-2 space-y-2">
        {citations.map((item) => {
          const sha = item.metadata?.commit_sha
          return (
            <li key={item.id} className="text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge value={item.class} />
                {/* A citation exists to be checked, so where the provider has a
                    page for it — the file at that commit, the build, the pull
                    request — the citation is the way there. */}
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-accent underline decoration-dotted underline-offset-2 hover:decoration-solid"
                    title={t('ask.openInAzure')}
                  >
                    <code>{item.citation ?? item.path ?? '—'}</code>
                    <ExternalLink size={9} className="flex-shrink-0 opacity-70" />
                  </a>
                ) : (
                  <code className="text-text-secondary">{item.citation ?? item.path ?? '—'}</code>
                )}
                {typeof sha === 'string' && (
                  <span className="text-text-muted">@ {sha.slice(0, 7)}</span>
                )}
              </div>
              {item.excerpt && (
                <p className="mt-0.5 truncate font-mono text-[10px] text-text-muted" title={item.excerpt}>
                  {item.excerpt}
                </p>
              )}
            </li>
          )
        })}
      </ul>
    </details>
  )
}

function evidenceClass(item: unknown): string {
  if (item && typeof item === 'object' && 'class' in item) {
    return String((item as { class?: string }).class || '').toUpperCase()
  }
  return ''
}

export function AskDynamateChip({ onClick }: { onClick: () => void }) {
  const t = useT()
  return createPortal(
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-6 right-6 z-20 flex items-center gap-2 rounded-full border border-accent/30 bg-surface px-3 py-2 text-[13px] font-semibold text-accent shadow-sm hover:bg-accent-light"
      aria-label={t('ask.open')}
    >
      <Sparkles size={14} />
      {t('ask.title')}
    </button>,
    document.body
  )
}
