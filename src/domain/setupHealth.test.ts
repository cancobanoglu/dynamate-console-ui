import { describe, expect, it } from 'vitest'
import type { SetupStatus } from '../types'
import { unconfiguredServices } from './setupHealth'

function setupStatus(configured: {
  git?: boolean
  slack?: boolean
  database?: boolean
  redis?: boolean
  claudeCodePath?: string
} = {}): SetupStatus {
  return {
    git: { configured: configured.git ?? true, connections: [] },
    slack: { configured: configured.slack ?? true, connections: [] },
    claude_code: {
      path: configured.claudeCodePath ?? '/usr/bin/claude',
      max_turns: 40,
      timeout_seconds: 1800,
    },
    database: { configured: configured.database ?? true },
    redis: { configured: configured.redis ?? true },
  }
}

describe('unconfiguredServices', () => {
  it('reports nothing when every service is configured', () => {
    expect(unconfiguredServices(setupStatus())).toEqual([])
  })

  it.each(['git', 'slack', 'database', 'redis'] as const)(
    'reports %s when it is not configured',
    (service) => {
      expect(unconfiguredServices(setupStatus({ [service]: false }))).toEqual([service])
    }
  )

  it('reports claude_code when the platform knows no path to it', () => {
    expect(unconfiguredServices(setupStatus({ claudeCodePath: '' }))).toEqual(['claude_code'])
  })

  it('reports every unconfigured service, in a stable order', () => {
    const status = setupStatus({ redis: false, git: false, slack: false })

    expect(unconfiguredServices(status)).toEqual(['git', 'slack', 'redis'])
  })
})
