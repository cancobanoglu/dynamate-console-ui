import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import { Radar, Sparkles, Trash2, X } from 'lucide-react'
import { copilotApi } from '../../lib/api'
import { useAskAnchor, type AskAnchor } from './askAnchorContext'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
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

const SNAPSHOT_LABELS: Record<string, { label: string; className: string }> = {
  completed: { label: 'Snapshot fresh', className: 'border-green-200 bg-green-50 text-green-700' },
  fresh: { label: 'Snapshot fresh', className: 'border-green-200 bg-green-50 text-green-700' },
  running: { label: 'Scanning…', className: 'border-accent/30 bg-accent-light text-accent' },
  queued: { label: 'Scan queued', className: 'border-accent/30 bg-accent-light text-accent' },
  stale: { label: 'Snapshot stale', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  failed: { label: 'Scan failed', className: 'border-red-200 bg-red-50 text-red-700' },
  never_scanned: { label: 'Never scanned', className: 'border-border bg-surface-muted text-text-muted' },
}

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

export function AskDynamatePanel({
  projectId,
  projectName,
  snapshotStatus = 'never_scanned',
  scopeType: scopeTypeProp,
  scopeId: scopeIdProp,
  open,
  onClose,
}: AskDynamatePanelProps) {
  // What the screen behind the panel is showing, unless a caller states it.
  const anchor = useAskAnchor()
  const scopeType = scopeTypeProp ?? anchor.kind
  const scopeId = scopeIdProp ?? (scopeTypeProp ? undefined : anchor.id)
  const scopeLabel = scopeIdProp ?? (scopeTypeProp ? undefined : anchor.label)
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
      toast.error('Copilot could not answer')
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

  const snapshotMeta = SNAPSHOT_LABELS[snapshotStatus] ?? SNAPSHOT_LABELS.never_scanned

  return createPortal(
    <>
      {/* Only on small screens, where a floating card cannot avoid covering the
          page anyway. On desktop there is deliberately no scrim: the page stays
          live so you can scroll to the thing you are asking about. */}
      <button
        type="button"
        aria-label="Close Ask Dynamate"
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
          'sm:inset-x-auto sm:right-5 sm:bottom-5 sm:top-24 sm:rounded-2xl',
          'sm:w-[min(400px,calc(100vw-2.5rem))]'
        )}
        aria-label="Ask Dynamate"
      >
        <header className="flex-shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-accent">
              <Sparkles size={14} />
              <p className="text-[13px] font-semibold text-text-primary">Ask Dynamate</p>
            </div>
            <p className="mt-0.5 truncate text-[12px] text-text-secondary">{projectName}</p>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearThread}
                title="Start a new thread"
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
            {snapshotMeta.label}
          </span>
          <span className="rounded-full border border-border bg-bg px-2 py-0.5 text-[10px] font-medium text-text-muted">
            mutate blocked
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
              Evidence-grounded answers only. Try a question the snapshot can answer:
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
                <p className="mb-0.5 font-semibold">Answered without the model</p>
                {latest.degraded_reason}
              </div>
            )}
            {unanswered.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                <p className="mb-1 font-semibold">Not covered by this snapshot</p>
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
                <p className="text-[11px] font-semibold text-text-muted">Ask next</p>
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
              {ask.isPending ? '…' : 'Ask'}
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

  return (
    <div className={cn('rounded-lg px-3 py-2 text-[13px]', isUser ? 'bg-accent-light/60 text-text-primary' : 'border border-border bg-bg/50')}>
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-text-muted">
        {isUser ? 'You' : 'Dynamate'}
      </p>
      <pre className="whitespace-pre-wrap font-sans text-[13px] leading-relaxed">{message.content}</pre>

      {!isUser && (facts.length > 0 || assessments.length > 0 || degraded) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {facts.some((item) => evidenceClass(item) === 'FACT') && <EvidenceBadge value="FACT" />}
          {facts.some((item) => evidenceClass(item) === 'POLICY') && <EvidenceBadge value="POLICY" />}
          {assessments.length > 0 && <EvidenceBadge value="AI_ASSESSMENT" />}
          {degraded && (
            <span
              className="rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-text-muted"
              title="The reasoning engine was unavailable; this is a deterministic keyword match."
            >
              limited mode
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
        <ul className="mt-2 space-y-1 border-t border-border pt-2 text-[11px] text-text-secondary">
          {assessments.map((item, index) => (
            <li key={`${item.statement}-${index}`} className="flex gap-1.5">
              <span className="mt-px text-violet-600">•</span>
              <span>
                {item.statement}
                {typeof item.confidence === 'number' && (
                  <span className="ml-1 text-[10px] text-text-muted">
                    ({Math.round(item.confidence * 100)}% confidence)
                  </span>
                )}
              </span>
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
        <div className="whitespace-pre-wrap text-[12.5px] leading-relaxed text-text-primary">
          {turn.answer}
          <span className="ml-0.5 inline-block h-3 w-[2px] animate-pulse bg-accent align-middle" />
        </div>
      ) : (
        <p className="text-[12px] text-text-muted">
          {turn.activity.length > 0 ? 'Reading the system…' : 'Thinking…'}
        </p>
      )}
    </div>
  )
}

/** Each citation is a SystemEvidence row: a file, a line range, and a commit SHA. */
function CitationList({ citations }: { citations: CopilotCitation[] }) {
  return (
    <details className="rounded-lg border border-border bg-bg/40 px-3 py-2">
      <summary className="cursor-pointer text-[11px] font-semibold text-text-muted">
        Evidence ({citations.length})
      </summary>
      <ul className="mt-2 space-y-2">
        {citations.map((item) => {
          const sha = item.metadata?.commit_sha
          return (
            <li key={item.id} className="text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge value={item.class} />
                <code className="text-text-secondary">{item.citation ?? item.path ?? '—'}</code>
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
  return createPortal(
    <button
      type="button"
      onClick={onClick}
      className="fixed bottom-6 right-6 z-20 flex items-center gap-2 rounded-full border border-accent/30 bg-surface px-3 py-2 text-[13px] font-semibold text-accent shadow-sm hover:bg-accent-light"
      aria-label="Open Ask Dynamate"
    >
      <Sparkles size={14} />
      Ask Dynamate
    </button>,
    document.body
  )
}
