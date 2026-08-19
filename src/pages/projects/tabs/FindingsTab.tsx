import { TabSection } from '../../../components/ui/TabSection'
import { SystemFindings } from '../../../components/findings/SystemFindings'

/**
 * What is wrong with this system.
 *
 * Its own screen rather than the third panel on the architecture page: "is
 * anything inconsistent?" is a different question from "how is this connected?",
 * and answering both in one place is how thirty-four findings stayed invisible.
 */
export function FindingsTab({ projectId }: { projectId: string }) {
  return (
    <TabSection
      title="Findings"
      description="What the scan found inconsistent — read from files, not judged"
    >
      <SystemFindings projectId={projectId} />
    </TabSection>
  )
}
