import type { StepGroup } from '../../../domain/runActivity'

/** What the reader chose to see of a run's activity. */
export interface ActivityView {
  /** The log as it was written, in place of the steps. */
  raw: boolean
  group: StepGroup
}

export const WHOLE_ACTIVITY: ActivityView = { raw: false, group: 'all' }
