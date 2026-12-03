import type { SetupStatus } from '../types'

export type SetupService = 'git' | 'slack' | 'database' | 'redis'

const SERVICES: readonly SetupService[] = ['git', 'slack', 'database', 'redis']

/** Services the platform reports as not yet configured, in a stable display order. */
export function unconfiguredServices(status: SetupStatus): SetupService[] {
  return SERVICES.filter((service) => !status[service].configured)
}
