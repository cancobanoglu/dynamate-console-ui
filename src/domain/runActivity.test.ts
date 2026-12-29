import { describe, expect, it } from 'vitest'
import { changedFileNamed, stepsIn, stepsOf } from './runActivity'
import { parseUnifiedDiff } from './unifiedDiff'
import type { LogAction, SSELogEvent } from '../types'

const WORKSPACE = '/tmp/agent-tasks/92baf142-0237-4045-bbdf-36d9a31b1497'

function event(action: LogAction, detail: Record<string, unknown> | null = null, second = 0): SSELogEvent {
  const timestamp = new Date(Date.UTC(2026, 11, 28, 22, 36, second)).toISOString()
  return { type: 'log', action, detail, timestamp }
}

const tool = (detail: Record<string, unknown>, second = 0) => event('agent_tool_use', detail, second)
const kindAndSubject = (events: SSELogEvent[]) => stepsOf(events).map((step) => [step.kind, step.subject])

describe('stepsOf', () => {
  it('tells what each tool call did and to what', () => {
    expect(
      kindAndSubject([
        tool({ tool: 'Read', file: 'calc.py' }),
        tool({ tool: 'Edit', file: 'calc.py' }),
        tool({ tool: 'Write', file: 'notes.md' }),
        tool({ tool: 'MultiEdit', file: 'main.py' }),
        tool({ tool: 'Bash', command: 'pytest -q' }),
        tool({ tool: 'Grep', pattern: 'def add' }),
        tool({ tool: 'LS', path: 'src' }),
      ])
    ).toEqual([
      ['read', 'calc.py'],
      ['edit', 'calc.py'],
      ['edit', 'notes.md'],
      ['edit', 'main.py'],
      ['command', 'pytest -q'],
      ['search', 'def add'],
      ['search', 'src'],
    ])
  })

  it('names any other tool, and a tool server with its action', () => {
    expect(
      kindAndSubject([tool({ tool: 'WebFetch' }), tool({ tool: 'mcp__github__create_issue', action: 'create_issue' })])
    ).toEqual([
      ['tool', 'WebFetch'],
      ['tool', 'github: create_issue'],
    ])
  })

  it('shows files and commands without the folder the run happened to work in', () => {
    expect(
      kindAndSubject([
        event('workspace_ready', { path: WORKSPACE }),
        tool({ tool: 'Write', file: `${WORKSPACE}/src/merhaba.txt` }),
        tool({ tool: 'Bash', command: `cd ${WORKSPACE} && cat ${WORKSPACE}/src/merhaba.txt` }),
      ]).slice(1)
    ).toEqual([
      ['edit', 'src/merhaba.txt'],
      ['command', 'cd . && cat src/merhaba.txt'],
    ])
  })

  it("carries the agent's notes, its questions and their answers", () => {
    expect(
      kindAndSubject([
        event('agent_progress', { message: 'Deneme başladı' }),
        event('checkpoint_created', { question: 'Hangi dal?' }),
        event('checkpoint_answered', { answer: 'main' }),
      ])
    ).toEqual([
      ['note', 'Deneme başladı'],
      ['question', 'Hangi dal?'],
      ['answer', 'main'],
    ])
  })

  it('tells how the run came to its end', () => {
    expect(
      kindAndSubject([event('task_completed', { summary: 'Yazıldı' }), event('task_failed', { error: 'exit code 1' })])
    ).toEqual([
      ['finished', 'Yazıldı'],
      ['failed', 'exit code 1'],
    ])
  })

  // The agent reports its result itself, or the platform keeps the last thing it said.
  it('finds what was said at the end, whoever recorded it', () => {
    expect(
      kindAndSubject([event('task_completed', { output: 'Tamam.' }), event('task_failed', { summary: 'Testler kırık' })])
    ).toEqual([
      ['finished', 'Tamam.'],
      ['failed', 'Testler kırık'],
    ])
  })

  it('keeps what the platform itself did as steps without a subject', () => {
    expect(kindAndSubject([event('task_started'), event('agent_running'), event('run_stopped')])).toEqual([
      ['platform', ''],
      ['platform', ''],
      ['platform', ''],
    ])
  })

  it('counts the seconds from the first event', () => {
    const steps = stepsOf([event('task_started', null, 3), tool({ tool: 'Bash', command: 'ls' }, 10)])

    expect(steps.map((step) => step.elapsedSeconds)).toEqual([0, 7])
  })
})

describe('stepsIn', () => {
  const steps = stepsOf([
    event('task_started'),
    tool({ tool: 'Read', file: 'a' }),
    tool({ tool: 'Edit', file: 'a' }),
    tool({ tool: 'Bash', command: 'pytest' }),
    event('agent_progress', { message: 'Bitti' }),
    event('checkpoint_created', { question: 'Tamam mı?' }),
  ])

  it('picks the steps of one group', () => {
    const subjects = (group: Parameters<typeof stepsIn>[1]) => stepsIn(steps, group).map((step) => step.subject)

    expect(subjects('edits')).toEqual(['a'])
    expect(subjects('commands')).toEqual(['pytest'])
    expect(subjects('messages')).toEqual(['Bitti', 'Tamam mı?'])
    expect(stepsIn(steps, 'all')).toHaveLength(steps.length)
  })
})

describe('changedFileNamed', () => {
  const files = parseUnifiedDiff(
    'diff --git a/src/calc.py b/src/calc.py\n--- a/src/calc.py\n+++ b/src/calc.py\n@@ -1 +1 @@\n-a\n+b\n'
  )

  it('finds the change a step made, also when the step names the whole path', () => {
    expect(changedFileNamed('src/calc.py', files)?.path).toBe('src/calc.py')
    expect(changedFileNamed(`${WORKSPACE}/src/calc.py`, files)?.path).toBe('src/calc.py')
  })

  it('does not take a file for another whose name ends alike', () => {
    expect(changedFileNamed('src/my-src/calc.py.bak', files)).toBeUndefined()
    expect(changedFileNamed('calc.py', files)).toBeUndefined()
  })
})
