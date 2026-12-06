import type { SetupStatus } from '../types'

export type SetupService = 'git' | 'slack' | 'database' | 'redis' | 'claude_code'

const CONNECTED_SERVICES = ['git', 'slack', 'database', 'redis'] as const

/** Services the platform reports as not yet configured, in a stable display order. */
export function unconfiguredServices(status: SetupStatus): SetupService[] {
  const unconfigured: SetupService[] = CONNECTED_SERVICES.filter(
    (service) => !status[service].configured
  )
  if (!status.claude_code.path) unconfigured.push('claude_code')
  return unconfigured
}
