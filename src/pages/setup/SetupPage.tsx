import { useState } from 'react'
import { useQuery, useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  CheckCircle2,
  XCircle,
  RefreshCw,
  Database,
  Server,
  Terminal,
  GitBranch,
  MessageSquare,
  Star,
} from 'lucide-react'
import { setupApi } from '../../lib/api'
import { PageHeader } from '../../components/ui/PageHeader'
import { cn } from '../../lib/utils'
import type { SetupStatus, SetupConnectionSource } from '../../types'
import { Tag } from '../../components/ui/Tag'

interface ServiceDisplayConfig {
  label: string
  icon: React.ElementType
  getStatus: (status: SetupStatus) => boolean
  getDetail: (status: SetupStatus) => string | undefined
}

const CORE_SERVICES: ServiceDisplayConfig[] = [
  {
    label: 'Database',
    icon: Database,
    getStatus: (s) => s.database?.configured ?? false,
    getDetail: (s) =>
      s.database?.configured ? 'Connected' : 'Disconnected',
  },
  {
    label: 'Redis',
    icon: Server,
    getStatus: (s) => s.redis?.configured ?? false,
    getDetail: (s) =>
      s.redis?.configured ? 'Connected' : 'Disconnected',
  },
  {
    label: 'Claude Code CLI',
    icon: Terminal,
    getStatus: (s) => !!s.claude_code?.path,
    getDetail: (s) => {
      if (!s.claude_code?.path) return 'Not configured'
      const parts = [`Path: ${s.claude_code.path}`]
      if (s.claude_code.max_turns) parts.push(`Max turns: ${s.claude_code.max_turns}`)
      if (s.claude_code.timeout_seconds) parts.push(`Timeout: ${s.claude_code.timeout_seconds}s`)
      return parts.join(' · ')
    },
  },
]

function ConnectionSourceRow({ source }: { source: SetupConnectionSource }) {
  return (
    <div className="flex items-center gap-2 text-sm text-text-secondary ml-[23px]">
      <span className="capitalize">{source.provider}</span>
      <span className="text-text-muted">·</span>
      <span>{source.label}</span>
      {source.is_default && (
        <Tag icon={<Star size={11} />}>Default</Tag>
      )}
    </div>
  )
}

export function SetupPage() {
  const [slackResult, setSlackResult] = useState<{
    ok: boolean
    message: string
  } | null>(null)
  const [gitlabResult, setGitlabResult] = useState<{
    ok: boolean
    message: string
  } | null>(null)

  const {
    data: status,
    isLoading,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ['setup', 'status'],
    queryFn: setupApi.getStatus,
    retry: false,
  })

  const slackMutation = useMutation({
    mutationFn: setupApi.testSlack,
    onSuccess: (result) => {
      const msg = result.ok
        ? `Slack connected${result.channel ? ` · Channel: ${result.channel}` : ''}`
        : result.error ?? 'Slack test failed'
      if (result.ok) toast.success(msg)
      else toast.error(msg)
      setSlackResult({ ok: result.ok, message: msg })
    },
    onError: () => {
      toast.error('Slack test failed')
      setSlackResult({ ok: false, message: 'Slack test failed' })
    },
  })

  const gitlabMutation = useMutation({
    mutationFn: setupApi.testGitlab,
    onSuccess: (result) => {
      const msg = result.ok
        ? `GitLab connected${result.user ? ` · User: ${result.user}` : ''}`
        : result.error ?? 'GitLab test failed'
      setGitlabResult({ ok: result.ok, message: msg })
    },
    onError: () =>
      setGitlabResult({ ok: false, message: 'GitLab test failed' }),
  })

  const coreIssues = status
    ? CORE_SERVICES.filter((svc) => !svc.getStatus(status)).length
    : 0
  const gitConfigured = status?.git?.configured ?? false
  const slackConfigured = status?.slack?.configured ?? false
  const issues = coreIssues + (gitConfigured ? 0 : 1) + (slackConfigured ? 0 : 1)

  return (
    <div>
      <PageHeader
        title="Setup & Diagnostics"
        subtitle="Platform health and connectivity checks"
        actions={
          <button
            className="btn btn-secondary"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw
              size={14}
              className={isFetching ? 'animate-spin' : ''}
            />
            Refresh Status
          </button>
        }
      />

      <div className="card mb-4">
        <h2 className="mb-1">System Health</h2>
        {issues > 0 ? (
          <p className="text-bad-fg mb-4">
            {issues} issue{issues > 1 ? 's' : ''} detected
          </p>
        ) : (
          <p className="text-good-fg mb-4">All systems operational</p>
        )}

        {isLoading ? (
          <div className="py-8 text-center text-text-secondary text-base">
            Checking services...
          </div>
        ) : status ? (
          <div className="space-y-0">
            {CORE_SERVICES.map((svc) => {
              const ok = svc.getStatus(status)
              const detail = svc.getDetail(status)
              const Icon = svc.icon
              return (
                <div
                  key={svc.label}
                  className="flex items-start gap-4 py-3.5 border-b border-border last:border-0"
                >
                  <div
                    className={cn(
                      'w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0',
                      ok ? 'bg-good-bg' : 'bg-bad-bg'
                    )}
                  >
                    <Icon
                      size={15}
                      className={ok ? 'text-good-fg' : 'text-bad-fg'}
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      {ok ? (
                        <CheckCircle2 size={15} className="text-good-fg" />
                      ) : (
                        <XCircle size={15} className="text-bad-fg" />
                      )}
                      <p className="font-bold text-text-primary">
                        {svc.label}
                      </p>
                    </div>
                    {detail && (
                      <p className="text-sm text-text-secondary ml-[23px]">
                        {detail}
                      </p>
                    )}
                  </div>
                </div>
              )
            })}

            <div className="flex items-start gap-4 py-3.5 border-b border-border">
              <div
                className={cn(
                  'w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0',
                  gitConfigured ? 'bg-good-bg' : 'bg-bad-bg'
                )}
              >
                <GitBranch
                  size={15}
                  className={gitConfigured ? 'text-good-fg' : 'text-bad-fg'}
                />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  {gitConfigured ? (
                    <CheckCircle2 size={15} className="text-good-fg" />
                  ) : (
                    <XCircle size={15} className="text-bad-fg" />
                  )}
                  <p className="font-bold text-text-primary">
                    Git Providers
                  </p>
                </div>
                {gitConfigured && status.git.connections?.length > 0 ? (
                  <div className="mt-1 space-y-0.5">
                    {status.git.connections.map((conn, i) => (
                      <ConnectionSourceRow key={i} source={conn} />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary ml-[23px]">
                    No git connections configured
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-start gap-4 py-3.5 last:border-0">
              <div
                className={cn(
                  'w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0',
                  slackConfigured ? 'bg-good-bg' : 'bg-bad-bg'
                )}
              >
                <MessageSquare
                  size={15}
                  className={slackConfigured ? 'text-good-fg' : 'text-bad-fg'}
                />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  {slackConfigured ? (
                    <CheckCircle2 size={15} className="text-good-fg" />
                  ) : (
                    <XCircle size={15} className="text-bad-fg" />
                  )}
                  <p className="font-bold text-text-primary">
                    Notifications
                  </p>
                </div>
                {slackConfigured && status.slack.connections?.length > 0 ? (
                  <div className="mt-1 space-y-0.5">
                    {status.slack.connections.map((conn, i) => (
                      <ConnectionSourceRow key={i} source={conn} />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-text-secondary ml-[23px]">
                    No notification connections configured
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-text-secondary text-base">
            Could not fetch status. Is the backend running?
          </div>
        )}
      </div>

      <div className="card">
        <h2 className="mb-4">Test Actions</h2>
        <div className="space-y-4">
          <div className="flex items-start justify-between py-3 border-b border-border">
            <div>
              <p className="font-bold text-text-primary mb-0.5">
                Send Test Slack Message
              </p>
              <p className="text-sm text-text-secondary">
                Sends a test message to the configured Slack channel
              </p>
              {slackResult && (
                <div
                  className={cn(
                    'mt-2 flex items-center gap-1.5 text-sm px-2.5 py-1.5 rounded-[6px]',
                    slackResult.ok
                      ? 'bg-good-bg text-good-fg'
                      : 'bg-bad-bg text-bad-fg'
                  )}
                >
                  {slackResult.ok ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <XCircle size={12} />
                  )}
                  {slackResult.message}
                </div>
              )}
            </div>
            <button
              className="btn btn-secondary btn-sm flex-shrink-0"
              onClick={() => slackMutation.mutate()}
              disabled={slackMutation.isPending}
            >
              {slackMutation.isPending ? 'Sending...' : 'Send Test Message'}
            </button>
          </div>

          <div className="flex items-start justify-between py-3">
            <div>
              <p className="font-bold text-text-primary mb-0.5">
                Test GitLab API
              </p>
              <p className="text-sm text-text-secondary">
                Verifies GitLab connection and API access using default credentials
              </p>
              {gitlabResult && (
                <div
                  className={cn(
                    'mt-2 flex items-center gap-1.5 text-sm px-2.5 py-1.5 rounded-[6px]',
                    gitlabResult.ok
                      ? 'bg-good-bg text-good-fg'
                      : 'bg-bad-bg text-bad-fg'
                  )}
                >
                  {gitlabResult.ok ? (
                    <CheckCircle2 size={12} />
                  ) : (
                    <XCircle size={12} />
                  )}
                  {gitlabResult.message}
                </div>
              )}
            </div>
            <button
              className="btn btn-secondary btn-sm flex-shrink-0"
              onClick={() => gitlabMutation.mutate()}
              disabled={gitlabMutation.isPending}
            >
              {gitlabMutation.isPending ? 'Testing...' : 'Test GitLab API'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
