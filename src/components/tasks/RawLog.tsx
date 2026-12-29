import { formatLogTimestamp } from '../../lib/utils'
import type { SSELogEvent } from '../../types'

/** The records as the platform sent them, line by line. Dark in both themes, so its texts are the dark theme's. */
export function RawLog({ events }: { events: SSELogEvent[] }) {
  return (
    <div className="dark min-h-full bg-accent-black p-4">
      {events.map((event, index) => (
        <div key={index} className="log-line text-text-secondary">
          <span className="mr-2 select-none text-text-muted">{formatLogTimestamp(event.timestamp)}</span>
          <span className="mr-2 text-text-primary">[{event.action}]</span>
          <span>{event.label}</span>
        </div>
      ))}
    </div>
  )
}
