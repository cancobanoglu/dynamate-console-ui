import { TabSection } from '../../../components/ui/TabSection'
import { SectionPrerequisites } from '../../../components/evidence/SectionPrerequisites'
import { LivePullRequests } from '../../../components/pull-requests/LivePullRequests'
import { useT } from '../../../i18n/context'

/**
 * Which code changes are active.
 *
 * The manual "Analyze pull request" form is gone. It asked for a repository and
 * a number to do what the Review button on each row already does with neither,
 * and the list it filled had stayed empty since the screen existed — a form
 * whose only output was a section that said "No ingested pull requests".
 */
export function PullRequestsTab({ projectId }: { projectId: string }) {
  const t = useT()
  return (
    <div className="space-y-4">
      <TabSection
        title={t('pullRequests.title')}
        description="Read straight from the provider — what is in flight, grouped into the changes the pull requests belong to"
      >
        <LivePullRequests projectId={projectId} />
      </TabSection>

      <SectionPrerequisites projectId={projectId} />
    </div>
  )
}
