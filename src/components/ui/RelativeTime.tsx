import { relativeTime, absoluteTime } from '../../lib/utils'

interface RelativeTimeProps {
  timestamp: string
  className?: string
}

export function RelativeTime({ timestamp, className }: RelativeTimeProps) {
  return (
    <span
      title={absoluteTime(timestamp)}
      className={className}
    >
      {relativeTime(timestamp)}
    </span>
  )
}
