import { formatLogTimestamp } from '../../lib/utils'
import type { SSELogEvent } from '../../types'

/** The records as the platform sent them, line by line. */
export function RawLog({ events }: { events: SSELogEvent[] }) {
  return (
    <div className="min-h-full bg-accent-black p-4">
      {events.map((event, index) => (
        <div key={index} className="log-line text-gray-300">
          <span className="mr-2 select-none text-gray-400">{formatLogTimestamp(event.timestamp)}</span>
          <span className="mr-2 text-gray-100">[{event.action}]</span>
          <span>{event.label}</span>
        </div>
      ))}
    </div>
  )
}
