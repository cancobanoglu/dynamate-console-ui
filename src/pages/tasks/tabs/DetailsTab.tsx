import { useQuery } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import { SlackOriginCard } from '../../../components/tasks/SlackOriginCard'
import { TabSection } from '../../../components/ui/TabSection'
import { outcomeOf } from '../../../domain/taskOutcome'
import { useT } from '../../../i18n/context'
import { checkpointsApi, modelEndpointsApi } from '../../../lib/api'
import { absoluteTime } from '../../../lib/utils'
import type { Checkpoint, Task } from '../../../types'
import { RunSummary } from '../RunSummary'

/** What the task was given, what it ran with and what was asked along the way. */
export function DetailsTab({ task }: { task: Task }) {
  const t = useT()
  const relatedFiles = task.context?.related_files ?? []

  // Until the task has been run, only the endpoints can name the one it chose for itself.
  const { data: endpoints } = useQuery({
    queryKey: ['model-endpoints'],
    queryFn: () => modelEndpointsApi.list(),
    enabled: Boolean(task.model_endpoint_id) && !task.run_metrics,
  })

  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="min-w-0 space-y-4">
        <TabSection title={t('task.details.description')}>
          {task.description ? (
            // Written as Markdown: a review's description carries the whole evidence brief.
            <div className="task-result-md max-w-[80ch] text-[13px]">
              <ReactMarkdown>{task.description}</ReactMarkdown>
            </div>
          ) : (
            <p className="text-[13px] text-text-secondary">{t('task.details.noDescription')}</p>
          )}
        </TabSection>
        {relatedFiles.length > 0 && (
          <TabSection title={t('task.details.relatedFiles')}>
            <ul className="space-y-1 break-all font-mono text-[12.5px] text-text-primary">
              {relatedFiles.map((file) => (
                <li key={file}>{file}</li>
              ))}
            </ul>
          </TabSection>
        )}
        <AnsweredQuestions taskId={task.id} />
      </div>

      <div className="min-w-0 space-y-4">
        <div className="card space-y-5">
          <About task={task} />
          <RunSummary task={task} endpoints={endpoints?.items} />
        </div>
        {task.source === 'slack' && task.external_ref?.slack && <SlackOriginCard slack={task.external_ref.slack} />}
      </div>
    </div>
  )
}

function About({ task }: { task: Task }) {
  const t = useT()
  const { branch } = outcomeOf(task)
  return (
    <div>
      <p className="form-label mb-2">{t('task.details.about')}</p>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
        <Fact label={t('task.details.created')} value={absoluteTime(task.created_at)} />
        <Fact label={t('task.details.started')} value={task.started_at && absoluteTime(task.started_at)} />
        <Fact label={t('task.details.ended')} value={task.completed_at && absoluteTime(task.completed_at)} />
        <Fact label={t('task.details.agent')} value={task.agent?.name} />
        <Fact label={t('task.details.project')} value={task.project?.name} />
        <Fact
          label={t('task.details.repository')}
          value={
            task.repository && (
              <a href={task.repository.repo_url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {task.repository.name}
              </a>
            )
          }
        />
        <Fact label={t('task.details.branchFrom')} value={<Branch name={task.branch_from} />} />
        <Fact label={t('task.details.branch')} value={branch && <Branch name={branch} />} />
        <Fact label={t('task.details.source')} value={task.source} />
      </dl>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  if (!value) return null
  return (
    <>
      <dt className="text-text-secondary">{label}</dt>
      <dd className="break-words text-text-primary">{value}</dd>
    </>
  )
}

function Branch({ name }: { name: string }) {
  return <span className="break-all font-mono text-[12.5px]">{name}</span>
}

function AnsweredQuestions({ taskId }: { taskId: string }) {
  const t = useT()
  const { data } = useQuery({
    queryKey: ['checkpoints', 'by-task', taskId, 'all'],
    queryFn: () => checkpointsApi.listByTask(taskId, { limit: 200 }),
  })
  const answered = data?.items.filter((checkpoint) => checkpoint.status === 'answered') ?? []
  if (answered.length === 0) return null
  return (
    <TabSection title={t('task.details.questions')}>
      <ul className="divide-y divide-border">
        {answered.map((checkpoint) => (
          <li key={checkpoint.id} className="space-y-1 py-3 text-[13px] first:pt-0 last:pb-0">
            <div className="checkpoint-md text-text-secondary">
              <ReactMarkdown>{checkpoint.question}</ReactMarkdown>
            </div>
            {checkpoint.answer && <p className="whitespace-pre-line text-text-primary">{checkpoint.answer}</p>}
            <AnsweredBy checkpoint={checkpoint} />
          </li>
        ))}
      </ul>
    </TabSection>
  )
}

function AnsweredBy({ checkpoint }: { checkpoint: Checkpoint }) {
  const t = useT()
  if (!checkpoint.answered_via) return null
  return (
    <p className="text-[12.5px] text-text-secondary">
      {t(`task.answeredVia.${checkpoint.answered_via}`)}
      {checkpoint.answered_by && ` · ${checkpoint.answered_by}`}
    </p>
  )
}
