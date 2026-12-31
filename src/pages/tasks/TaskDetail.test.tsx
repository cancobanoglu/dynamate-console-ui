import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { checkpointsApi, modelEndpointsApi, tasksApi } from '../../lib/api'
import { FakeEventSource, stubEventSource } from '../../test/eventSource'
import { renderWithProviders } from '../../test/render'
import type { Checkpoint, RunMetrics, Task } from '../../types'
import { toast } from 'sonner'
import { TaskDetail } from './TaskDetail'

vi.mock('../../lib/api', () => ({
  SSE_BASE: '',
  tasksApi: { get: vi.fn(), cancel: vi.fn(), rerun: vi.fn() },
  checkpointsApi: { listByTask: vi.fn(), answer: vi.fn() },
  modelEndpointsApi: { list: vi.fn() },
}))

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const tasks = vi.mocked(tasksApi)
const checkpoints = vi.mocked(checkpointsApi)

const CALC = `diff --git a/calc.py b/calc.py
--- a/calc.py
+++ b/calc.py
@@ -1,2 +1,2 @@
 def add(a, b):
-    return a - b
+    return a + b
`
const RAN: RunMetrics = {
  cli: 'opencode',
  cli_version: 'opencode v2.4.3',
  model: 'poc-coder',
  model_endpoint: { id: 'e-1', name: 'Self-hosted coder', base_url: 'http://litellm.internal:4000', context_window: null },
  ending: 'completed',
  duration_seconds: 7.412,
  turns: 4,
  input_tokens: 48082,
  output_tokens: 454,
}
const RUNNING: Task = {
  id: 't-1',
  title: 'Fix add',
  description: 'The sum is wrong.',
  status: 'running',
  kind: 'coding',
  source: 'api',
  repo_url: 'https://git.example/calc.git',
  branch_from: 'main',
  created_at: '2026-12-28T22:36:00Z',
  started_at: '2026-12-28T22:36:01Z',
}
const DONE: Task = {
  ...RUNNING,
  status: 'done',
  completed_at: '2026-12-28T22:36:20Z',
  run_metrics: RAN,
  result: {
    summary: 'The sign in `add` was wrong.',
    branch: 'feat/fix-add',
    mr_url: 'https://git.example/calc/pull/9',
    changes: { base: 'main', stat: '', diff: CALC, truncated: false },
  },
}
const QUESTION: Checkpoint = {
  id: 'c-1',
  task_id: 't-1',
  question: 'Which branch?',
  status: 'pending',
  created_at: '2026-12-28T22:36:10Z',
}

const event = (action: string, detail: Record<string, unknown> | null, second: number) => ({
  type: 'log',
  action,
  detail,
  label: action,
  timestamp: `2026-12-28T22:36:${String(second).padStart(2, '0')}Z`,
})

function open(task: Task, query = '') {
  tasks.get.mockResolvedValue(task)
  renderWithProviders(
    <Routes>
      <Route path="/tasks/:id" element={<TaskDetail />} />
    </Routes>,
    { route: `/tasks/${task.id}${query}` }
  )
  return screen.findByRole('heading', { name: task.title })
}

const tab = (name: RegExp) => screen.getByRole('tab', { name })
const shownTab = () => screen.getByRole('tab', { selected: true })

beforeEach(() => {
  stubEventSource()
  Element.prototype.scrollIntoView = vi.fn()
  checkpoints.listByTask.mockResolvedValue({ items: [], total: 0 })
  vi.mocked(modelEndpointsApi.list).mockResolvedValue({ items: [], total: 0 })
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

describe('Task screen: an ended task', () => {
  it('opens on the outcome: what the agent says, what changed and the pull request', async () => {
    await open(DONE)

    expect(shownTab()).toHaveTextContent('Overview')
    expect(screen.getByText(/The sign in/)).toBeInTheDocument()
    expect(screen.getByText('1 file changed')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Pull request' })).toHaveAttribute('href', 'https://git.example/calc/pull/9')
  })

  it('says in its header what ran it and what that cost', async () => {
    await open(DONE)

    const run = screen.getByRole('group', { name: 'Run' })
    expect(run).toHaveTextContent('OpenCode')
    expect(run).toHaveTextContent('poc-coder via Self-hosted coder')
    expect(run).toHaveTextContent('7.4 s')
    expect(run).toHaveTextContent('4 turns')
    expect(run).toHaveTextContent('48,082 in · 454 out')
  })

  it("passes on the platform's remark about how the result came about", async () => {
    await open({ ...DONE, result: { ...DONE.result, note: 'Agent exited non-zero but its changes were pushed' } })

    expect(screen.getByText('Agent exited non-zero but its changes were pushed')).toBeInTheDocument()
  })

  it('leads from the outcome to a changed file', async () => {
    await open(DONE)

    fireEvent.click(screen.getByRole('button', { name: /calc\.py/ }))

    expect(shownTab()).toHaveTextContent('Changes 1')
    expect(screen.getByText('return a + b', { exact: false })).toBeInTheDocument()
  })

  it('shows the error of a failed task with the steps before it, and offers to run it again', async () => {
    tasks.rerun.mockResolvedValue({ ...RUNNING, id: 't-2' })
    await open({ ...DONE, status: 'failed', result: null, error: 'exit code 1' })
    FakeEventSource.latest().emit(event('agent_tool_use', { tool: 'Bash', command: 'pytest -q' }, 9))

    expect(screen.getByText('exit code 1')).toBeInTheDocument()
    expect(screen.getByText('pytest -q')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Rerun task' }))
    await waitFor(() => expect(tasks.rerun).toHaveBeenCalledWith('t-1'))
  })

  it('says of a failed task what became of its work', async () => {
    const note = 'The task did not finish, so its change was not delivered.'
    await open({ ...DONE, status: 'failed', result: { ...DONE.result, note }, error: 'exit code 1' })

    expect(screen.getByText('exit code 1')).toBeInTheDocument()
    expect(screen.getByText(note)).toBeInTheDocument()
    expect(screen.getByText('1 file changed')).toBeInTheDocument()
  })

  it('names the files that the repository keeps out of the change', async () => {
    const ignored = { names: [{ name: 'src/Log/', count: 1 }, { name: 'bin/', count: 12 }], more: 3 }
    await open({ ...DONE, result: { ...DONE.result, ignored } })

    const leftOut = within(screen.getByRole('list', { name: 'Files left out of the change' }))
    expect(leftOut.getAllByRole('listitem').map((item) => item.textContent)).toEqual(['src/Log/', 'bin/ (12)'])
    expect(screen.getByText('and 3 more')).toBeInTheDocument()
  })

  it('names them too when they are all that the run left', async () => {
    await open({ ...DONE, result: { summary: 'Done.', ignored: { names: [{ name: 'Log/', count: 1 }], more: 0 } } })

    expect(screen.getByText('No change was recorded for this run.')).toBeInTheDocument()
    expect(screen.getByText('Log/')).toBeInTheDocument()
    expect(screen.queryByText(/^and \d+ more$/)).not.toBeInTheDocument()
  })

  it.each(['done', 'failed'] as const)('says where the work of a %s task was kept, and until when', async (status) => {
    const kept = { folder: '/tmp/agent-tasks/kept/t-1/repo', until: '2027-01-07T12:00:00+00:00' }
    await open({ ...DONE, status, result: { ...DONE.result, kept } })

    expect(screen.getByText('/tmp/agent-tasks/kept/t-1/repo')).toBeInTheDocument()
    expect(screen.getByText(/They stay until January 7, 2027/)).toBeInTheDocument()
  })

  it('speaks of no kept folder when the work got where it belongs', async () => {
    await open(DONE)

    expect(screen.queryByText(/They stay until/)).not.toBeInTheDocument()
  })

  it('does not speak of left out files when there are none', async () => {
    await open(DONE)

    expect(screen.queryByText('Files left out of the change')).not.toBeInTheDocument()
  })

  it('announces the changes of a run that has only just ended', async () => {
    await open({ ...DONE, completed_at: new Date().toISOString(), result: { summary: 'Done.' } })

    expect(
      screen.getByText('The run has just ended. If it changed any files, they will appear here shortly.')
    ).toBeInTheDocument()
  })
})

describe('Task screen: a task under way', () => {
  it('opens on what is happening', async () => {
    await open(RUNNING)
    FakeEventSource.latest().emit(event('agent_tool_use', { tool: 'Edit', file: 'calc.py' }, 9))

    expect(shownTab()).toHaveTextContent('Activity')
    expect(screen.getByRole('listitem')).toHaveTextContent('calc.py')
  })

  it('stays where the reader is when the task ends, and picks up what the platform recorded', async () => {
    await open(RUNNING)
    tasks.get.mockResolvedValue(DONE)

    FakeEventSource.latest().emit({ type: 'status', status: 'done', timestamp: 'now' }, { type: 'done', status: 'done' })

    await waitFor(() => expect(tab(/Changes/)).toHaveTextContent('Changes 1'))
    expect(shownTab()).toHaveTextContent('Activity')
  })

  it("puts the agent's question above everything and sends the answer", async () => {
    checkpoints.listByTask.mockResolvedValue({ items: [QUESTION], total: 1 })
    checkpoints.answer.mockResolvedValue({ ...QUESTION, status: 'answered' })
    await open({ ...RUNNING, status: 'waiting_human' })

    expect(await screen.findByText('Which branch?')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText(/Type your answer/), { target: { value: 'main' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() => expect(checkpoints.answer).toHaveBeenCalledWith('c-1', 'main'))
    expect(checkpoints.listByTask).toHaveBeenCalledWith('t-1', { newest_first: true, limit: 1 })
  })

  it('takes the question away once it is answered, and does not call it timed out', async () => {
    checkpoints.listByTask.mockResolvedValue({ items: [QUESTION], total: 1 })
    checkpoints.answer.mockResolvedValue({ ...QUESTION, status: 'answered' })
    await open({ ...RUNNING, status: 'waiting_human' })
    fireEvent.change(await screen.findByPlaceholderText(/Type your answer/), { target: { value: 'main' } })
    const reads = tasks.get.mock.calls.length
    checkpoints.listByTask.mockResolvedValue({ items: [{ ...QUESTION, status: 'answered' }], total: 1 })

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    await waitFor(() => expect(screen.queryByText('Which branch?')).not.toBeInTheDocument())
    expect(screen.queryByText(/timed out/)).not.toBeInTheDocument()
    expect(tasks.get.mock.calls.length).toBeGreaterThan(reads)
  })

  it('says so when a question went unanswered for too long', async () => {
    checkpoints.listByTask.mockResolvedValue({ items: [{ ...QUESTION, status: 'timeout' }], total: 1 })
    await open({ ...RUNNING, status: 'waiting_human' })

    expect(await screen.findByText(/previous question timed out/)).toBeInTheDocument()
  })

  it('shows a question as soon as the log says that the agent waits for one', async () => {
    await open(RUNNING)
    checkpoints.listByTask.mockResolvedValue({ items: [QUESTION], total: 1 })
    tasks.get.mockResolvedValue({ ...RUNNING, status: 'waiting_human' })

    FakeEventSource.latest().emit({ type: 'status', status: 'waiting_human', timestamp: 'now' })

    expect(await screen.findByText('Which branch?')).toBeInTheDocument()
  })

  it('shows the next question at once, not the last one it knows', async () => {
    const next = { ...QUESTION, id: 'c-2', question: 'Which port?' }
    const says = (status: Task['status'], pending: Checkpoint) => {
      tasks.get.mockResolvedValue({ ...RUNNING, status })
      checkpoints.listByTask.mockResolvedValue({ items: [pending], total: 1 })
      FakeEventSource.latest().emit({ type: 'status', status, timestamp: 'now' })
    }
    checkpoints.listByTask.mockResolvedValue({ items: [QUESTION], total: 1 })
    await open({ ...RUNNING, status: 'waiting_human' })
    await screen.findByText('Which branch?')

    says('running', { ...QUESTION, status: 'answered' })
    await waitFor(() => expect(screen.queryByText('Which branch?')).not.toBeInTheDocument())
    says('waiting_human', next)

    expect(await screen.findByText('Which port?')).toBeInTheDocument()
  })

  it('does not carry a half-written answer over to another question', async () => {
    checkpoints.listByTask.mockResolvedValue({ items: [QUESTION], total: 1 })
    await open({ ...RUNNING, status: 'waiting_human' })
    fireEvent.change(await screen.findByPlaceholderText(/Type your answer/), { target: { value: 'mai' } })

    checkpoints.listByTask.mockResolvedValue({ items: [{ ...QUESTION, id: 'c-2', question: 'Which port?' }], total: 1 })
    FakeEventSource.latest().emit({ type: 'status', status: 'running', timestamp: 'now' })

    await screen.findByText('Which port?')
    expect(screen.getByPlaceholderText(/Type your answer/)).toHaveValue('')
  })

  it('reads the task once more when its log is complete', async () => {
    await open(DONE)
    tasks.get.mockResolvedValue({ ...DONE, title: 'Fix add, with its pull request' })

    FakeEventSource.latest().emit({ type: 'status', status: 'done', timestamp: 'now' }, { type: 'done', status: 'done' })

    expect(await screen.findByRole('heading', { name: 'Fix add, with its pull request' })).toBeInTheDocument()
  })

  it('reads the task again when the log tells a new status, and not each time it repeats one', async () => {
    await open({ ...RUNNING, status: 'pending', started_at: null })
    tasks.get.mockResolvedValue(RUNNING)
    const says = (status: string) => FakeEventSource.latest().emit({ type: 'status', status, timestamp: 'now' })

    says('running')
    await waitFor(() => expect(screen.getByRole('group', { name: 'Run' })).toHaveTextContent(/\d+:\d\d/))
    says('running')
    says('running')

    expect(tasks.get).toHaveBeenCalledTimes(2)
  })

  it('keeps reading the task while its log repeats the status', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    await open(RUNNING)
    const says = () => FakeEventSource.latest().emit({ type: 'status', status: 'running', timestamp: 'now' })

    for (let seconds = 0; seconds < 16; seconds += 2) {
      says()
      await act(() => vi.advanceTimersByTimeAsync(2_000))
    }

    expect(tasks.get).toHaveBeenCalledTimes(2)
    vi.useRealTimers()
  })

  it('does not call old steps current while the connection is lost', async () => {
    await open(RUNNING, '?tab=overview')
    FakeEventSource.latest().open()
    expect(screen.getByText('Happening now')).toBeInTheDocument()

    FakeEventSource.latest().fail()

    expect(screen.queryByText('Happening now')).not.toBeInTheDocument()
    expect(screen.getByText('Last steps')).toBeInTheDocument()
    expect(screen.getByText('Connection lost, reconnecting…')).toBeInTheDocument()
  })

  it('can be cancelled', async () => {
    vi.stubGlobal('confirm', () => true)
    tasks.cancel.mockResolvedValue({ ...RUNNING, status: 'cancelled' })
    await open(RUNNING)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel task' }))

    await waitFor(() => expect(tasks.cancel).toHaveBeenCalledWith('t-1'))
  })
})

describe('Task screen: cancelling too late', () => {
  it('says that the task had ended, and shows how', async () => {
    vi.stubGlobal('confirm', () => true)
    tasks.cancel.mockRejectedValue({ isAxiosError: true, response: { status: 409, data: { detail: 'ended' } } })
    await open(RUNNING)
    tasks.get.mockResolvedValue(DONE)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel task' }))

    expect(await screen.findByRole('link', { name: 'Pull request' })).toBeInTheDocument()
    expect(toast.error).toHaveBeenCalledWith('The task had already ended.')
  })
})

describe('Task screen: its sections', () => {
  it('opens the section and the file its address names', async () => {
    await open(DONE, '?tab=changes&file=calc.py')

    expect(shownTab()).toHaveTextContent('Changes')
    expect(
      within(screen.getByRole('navigation', { name: 'Changed files' })).getByRole('button', { name: /calc\.py/ })
    ).toHaveAttribute('aria-current', 'true')
  })

  it('keeps the chosen kind of steps while the reader looks at another section', async () => {
    await open(DONE, '?tab=activity')
    FakeEventSource.latest().emit(event('agent_tool_use', { tool: 'Bash', command: 'pytest -q' }, 9))
    fireEvent.click(screen.getByRole('button', { name: 'Commands 1' }))

    fireEvent.click(tab(/Details/))
    fireEvent.click(tab(/Activity/))

    expect(screen.getByRole('button', { name: 'Commands 1' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('leads from an edit in the activity to the change it made', async () => {
    await open(DONE, '?tab=activity')
    FakeEventSource.latest().emit(event('agent_tool_use', { tool: 'Edit', file: 'calc.py' }, 9))

    fireEvent.click(screen.getByRole('button', { name: 'Show the change in calc.py' }))

    expect(shownTab()).toHaveTextContent('Changes')
  })

  it('keeps the instructions, the run record and answered questions under details', async () => {
    checkpoints.listByTask.mockResolvedValue({ items: [{ ...QUESTION, status: 'answered', answer: 'main' }], total: 1 })
    await open(DONE)

    fireEvent.click(tab(/Details/))

    const details = within(screen.getByRole('tabpanel'))
    expect(details.getByText('The sum is wrong.')).toBeInTheDocument()
    expect(details.getByText('feat/fix-add')).toBeInTheDocument()
    expect(details.getByText('http://litellm.internal:4000')).toBeInTheDocument()
    expect(checkpoints.listByTask).toHaveBeenCalledWith('t-1', { limit: 200 })
    expect(await details.findByText('Which branch?')).toBeInTheDocument()
  })

  it('starts afresh when it goes on to another task', async () => {
    await open({ ...DONE, parent_task_id: 't-0' }, '?tab=activity')
    FakeEventSource.latest().emit(event('agent_progress', { message: 'From the first task' }, 9))
    tasks.get.mockResolvedValue({ ...DONE, id: 't-0', title: 'The original' })

    fireEvent.click(screen.getByRole('link', { name: 'original task' }))

    expect(await screen.findByRole('heading', { name: 'The original' })).toBeInTheDocument()
    expect(screen.queryByText('From the first task')).not.toBeInTheDocument()
    expect(FakeEventSource.open()).toHaveLength(1)
  })

  it('says so when there is no such task', async () => {
    tasks.get.mockRejectedValue(new Error('404'))
    renderWithProviders(
      <Routes>
        <Route path="/tasks/:id" element={<TaskDetail />} />
      </Routes>,
      { route: '/tasks/nope' }
    )

    expect(await screen.findByText('Task not found.')).toBeInTheDocument()
  })
})
