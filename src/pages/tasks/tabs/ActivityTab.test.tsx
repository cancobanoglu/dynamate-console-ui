import { useState } from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { stepsOf } from '../../../domain/runActivity'
import { parseUnifiedDiff } from '../../../domain/unifiedDiff'
import type { TaskLog } from '../../../components/tasks/useTaskLog'
import type { LogAction, SSELogEvent } from '../../../types'
import { ActivityTab } from './ActivityTab'
import { WHOLE_ACTIVITY, type ActivityView } from './activityView'

const event = (action: LogAction, detail: Record<string, unknown> | null, second: number): SSELogEvent => ({
  type: 'log',
  action,
  detail,
  label: `label of ${action}`,
  timestamp: `2026-12-28T22:36:${String(second).padStart(2, '0')}Z`,
})

const RUN = [
  event('task_started', null, 0),
  event('agent_tool_use', { tool: 'Read', file: 'calc.py' }, 4),
  event('agent_tool_use', { tool: 'Edit', file: 'calc.py' }, 9),
  event('agent_tool_use', { tool: 'Bash', command: 'pytest -q' }, 12),
  event('agent_progress', { message: 'Testler geçti' }, 15),
]
const CALC = parseUnifiedDiff(
  'diff --git a/calc.py b/calc.py\n--- a/calc.py\n+++ b/calc.py\n@@ -1 +1 @@\n-a\n+b\n'
)

/** The tab as its page holds it: the page keeps which view was chosen. */
function Tab({ events, state, taskOver, onOpenChange }: {
  events: SSELogEvent[]
  state: TaskLog['state']
  taskOver: boolean
  onOpenChange: (path: string) => void
}) {
  const [view, setView] = useState<ActivityView>(WHOLE_ACTIVITY)
  return (
    <ActivityTab
      taskOver={taskOver}
      log={{ events, state }}
      steps={stepsOf(events)}
      changedFiles={CALC}
      view={view}
      onChooseView={setView}
      onOpenChange={onOpenChange}
    />
  )
}

function show(events: SSELogEvent[] = RUN, state: TaskLog['state'] = 'ended', taskOver = true) {
  const onOpenChange = vi.fn()
  const props = { state, taskOver, onOpenChange }
  const { rerender } = render(<Tab events={events} {...props} />)
  return { onOpenChange, goOn: (more: SSELogEvent[]) => rerender(<Tab events={more} {...props} />) }
}

const rows = () => within(screen.getByRole('list')).getAllByRole('listitem')

describe('ActivityTab', () => {
  it('tells the run step by step, with the time since its start', () => {
    show()

    expect(rows()).toHaveLength(5)
    expect(rows()[0]).toHaveTextContent(/0:00.*Task started/)
    expect(rows()[2]).toHaveTextContent(/0:09.*Changed.*calc\.py/)
    expect(rows()[3]).toHaveTextContent(/0:12.*Ran.*pytest -q/)
    expect(rows()[4]).toHaveTextContent(/0:15.*Agent.*Testler geçti/)
  })

  it('names the end of a run that had nothing to say in the reader\'s words', () => {
    show([event('task_completed', {}, 1)])

    expect(rows()[0]).toHaveTextContent(/^0:00Finished$/)
  })

  it('narrows the steps to one kind and says how many there are', () => {
    show()

    fireEvent.click(screen.getByRole('button', { name: 'Commands 1' }))

    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toHaveTextContent('pytest -q')
  })

  it('leads from an edit to the change it made', () => {
    const { onOpenChange } = show()

    fireEvent.click(screen.getByRole('button', { name: 'Show the change in calc.py' }))

    expect(onOpenChange).toHaveBeenCalledWith('calc.py')
  })

  it('offers no change to look at where a file was only read or its change is not recorded', () => {
    show([event('agent_tool_use', { tool: 'Read', file: 'calc.py' }, 1), event('agent_tool_use', { tool: 'Edit', file: 'x.py' }, 2)])

    expect(screen.queryByRole('button', { name: /Show the change/ })).not.toBeInTheDocument()
  })

  it('still shows the raw log to whoever wants it', () => {
    show()

    fireEvent.click(screen.getByRole('button', { name: 'Raw log' }))

    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByText('label of task_started')).toBeInTheDocument()
  })

  it.each([
    ['connecting', 'Waiting for the first step…'],
    ['ended', 'No steps were recorded.'],
  ] as const)('says what an empty log means while the connection is %s', (state, message) => {
    show([], state)

    expect(screen.getByText(message)).toBeInTheDocument()
  })

  describe('with more steps than fit', () => {
    const scrolledTo = () => screen.getByRole('list').parentElement!.scrollTop

    afterEach(() => vi.restoreAllMocks())

    it('keeps the latest step of a running task in sight', () => {
      vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900)
      show(RUN, 'live', false)

      expect(scrolledTo()).toBe(900)
    })

    it('goes along when a new step arrives', () => {
      const height = vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900)
      const { goOn } = show(RUN, 'live', false)

      height.mockReturnValue(1200)
      goOn([...RUN, event('agent_progress', { message: 'Bitiyor' }, 20)])

      expect(scrolledTo()).toBe(1200)
    })

    it('lets go while the reader reads further up, and follows again when asked to', () => {
      vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900)
      vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(300)
      const { goOn } = show(RUN, 'live', false)
      const list = screen.getByRole('list').parentElement!

      list.scrollTop = 100
      fireEvent.scroll(list)
      goOn([...RUN, event('agent_progress', { message: 'Bitiyor' }, 20)])
      expect(scrolledTo()).toBe(100)

      fireEvent.click(screen.getByRole('button', { name: 'Go to the latest step' }))
      expect(scrolledTo()).toBe(900)
      expect(screen.queryByRole('button', { name: 'Go to the latest step' })).not.toBeInTheDocument()
    })

    it('starts an ended task at its first step, also while its log still loads', () => {
      vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(900)
      show(RUN, 'connecting', true)

      expect(scrolledTo()).toBe(0)
    })
  })

  it('calls only the log of a running task live', () => {
    show(RUN, 'live', false)
    expect(screen.getByText('Live')).toBeInTheDocument()

    cleanup()
    show(RUN, 'live', true) // the platform may still add a record or two

    expect(screen.queryByText('Live')).not.toBeInTheDocument()
  })

  it('says when the connection broke off', () => {
    show(RUN, 'lost')

    expect(screen.getByText('Connection lost, reconnecting…')).toBeInTheDocument()
  })
})
