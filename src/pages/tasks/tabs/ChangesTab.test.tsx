import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ChangesTab } from './ChangesTab'
import type { Task, TaskChanges } from '../../../types'

const CALC = `diff --git a/src/calc.py b/src/calc.py
index 5f6ed6e..1be8c6a 100644
--- a/src/calc.py
+++ b/src/calc.py
@@ -7,3 +7,4 @@ def add(a, b):
 def add(a, b):
-    return a - b
+    return a + b
+
 # end
`
const RENAMED = `diff --git a/old.md b/docs/new.md
similarity index 100%
rename from old.md
rename to docs/new.md
`
const PICTURE = `diff --git a/logo.png b/logo.png
index 8352675..1592e5c 100644
Binary files a/logo.png and b/logo.png differ
`

const KEPT = { folder: '/tmp/agent-tasks/kept/t-1/repo', until: '2027-01-07T12:00:00+00:00' }

const long = (lines: number) =>
  `diff --git a/big.txt b/big.txt\nnew file mode 100644\n--- /dev/null\n+++ b/big.txt\n@@ -0,0 +1,${lines} @@\n` +
  Array.from({ length: lines }, (_, i) => `+satir ${i + 1}\n`).join('')

function task(changes: Partial<TaskChanges> | null, over: Partial<Task> = {}): Task {
  return {
    id: 't-1',
    title: 'Fix add',
    status: 'done',
    kind: 'coding',
    source: 'api',
    branch_from: 'main',
    repo_url: 'https://git.example/calc.git',
    created_at: '2026-12-29T09:50:00Z',
    result: changes && { changes: { base: 'main', stat: '', diff: '', truncated: false, ...changes } },
    ...over,
  }
}

function show(shown: Task, selectedPath: string | null = null) {
  const onSelect = vi.fn()
  render(<ChangesTab task={shown} selectedPath={selectedPath} onSelect={onSelect} />)
  return { onSelect }
}

const fileList = () => screen.getByRole('navigation', { name: 'Changed files' })
const change = (path: string) => screen.getByRole('region', { name: path })

const scrollIntoView = vi.fn()
beforeEach(() => {
  scrollIntoView.mockClear()
  Element.prototype.scrollIntoView = scrollIntoView
})

describe('ChangesTab', () => {
  it('sums up what the run changed and against which branch', () => {
    show(task({ diff: CALC + RENAMED }))

    expect(screen.getByText('2 files changed')).toBeInTheDocument()
    expect(screen.getByText('against main')).toBeInTheDocument()
  })

  it('lists every file with its added and removed lines', () => {
    show(task({ diff: CALC + RENAMED }))

    const entry = within(fileList()).getByRole('button', { name: /calc\.py/ })
    expect(entry).toHaveTextContent('+2')
    expect(entry).toHaveTextContent('−1')
    expect(within(fileList()).getByRole('button', { name: /new\.md/ })).toBeInTheDocument()
  })

  it('shows the lines with their numbers in the old and the new file', () => {
    show(task({ diff: CALC }))

    const removed = within(change('src/calc.py')).getByText('return a - b', { exact: false }).closest('[data-line]')
    const added = within(change('src/calc.py')).getByText('return a + b', { exact: false }).closest('[data-line]')
    expect(removed).toHaveAttribute('data-line', 'removed')
    expect(removed).toHaveTextContent(/^8/)
    expect(added).toHaveAttribute('data-line', 'added')
    expect(added).toHaveTextContent(/^8/)
  })

  it('goes to a file picked in the list', () => {
    const { onSelect } = show(task({ diff: CALC + RENAMED }))

    fireEvent.click(within(fileList()).getByRole('button', { name: /new\.md/ }))

    expect(onSelect).toHaveBeenCalledWith('docs/new.md')
    expect(scrollIntoView.mock.contexts.at(-1)).toBe(change('docs/new.md'))
  })

  it('opens at the file it was asked for', () => {
    show(task({ diff: CALC + RENAMED }), 'docs/new.md')

    expect(scrollIntoView.mock.contexts.at(-1)).toBe(change('docs/new.md'))
  })

  it('folds a file away and back', () => {
    show(task({ diff: CALC }))
    const toggle = within(change('src/calc.py')).getByRole('button', { name: /src\/calc\.py/ })

    fireEvent.click(toggle)
    expect(screen.queryByText('return a + b', { exact: false })).not.toBeInTheDocument()

    fireEvent.click(toggle)
    expect(screen.getByText('return a + b', { exact: false })).toBeInTheDocument()
  })

  it('unfolds a file that is picked in the list', () => {
    show(task({ diff: CALC }))
    fireEvent.click(within(change('src/calc.py')).getByRole('button', { name: /src\/calc\.py/ }))

    fireEvent.click(within(fileList()).getByRole('button', { name: /calc\.py/ }))

    expect(screen.getByText('return a + b', { exact: false })).toBeInTheDocument()
  })

  it('keeps a very long change folded until it is wanted', () => {
    show(task({ diff: CALC + long(900) }))
    expect(screen.queryByText('satir 900')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show 900 lines' }))

    expect(screen.getByText('satir 900')).toBeInTheDocument()
  })

  it('says where a renamed file was and that a binary file has nothing to show', () => {
    show(task({ diff: RENAMED + PICTURE }))

    expect(within(change('docs/new.md')).getByText('Moved from old.md')).toBeInTheDocument()
    expect(within(change('logo.png')).getByText('Binary file, no lines to show.')).toBeInTheDocument()
    expect(screen.queryByText('+0')).not.toBeInTheDocument()
  })

  it('warns when only a part of the change was kept, and gives the totals of the whole', () => {
    show(task({ diff: CALC, truncated: true, stat: ' 41 files changed, 1204 insertions(+), 3 deletions(-)' }))

    expect(screen.getByText('41 files changed')).toBeInTheDocument()
    expect(screen.getByText(/shows 1 of 41 files/)).toBeInTheDocument()
  })

  it.each([
    ['on the branch', { branch: 'feat/fix-add', kept: KEPT }, 'The full change is on the branch.'],
    ['in the folder that was kept', { kept: KEPT }, `All of it is in the folder that is kept until January 7, 2027: ${KEPT.folder}`],
  ])('says that the rest is %s', (_, where, said) => {
    const cut = task({ diff: CALC, truncated: true })
    show({ ...cut, result: { ...cut.result, ...where } })

    expect(screen.getByText(said, { exact: false })).toBeInTheDocument()
  })

  it('says that the rest was not kept when it is nowhere', () => {
    show(task({ diff: CALC, truncated: true }))

    expect(screen.getByText(/The rest was not kept anywhere\.$/)).not.toHaveTextContent(/branch|folder/)
  })
})

describe('ChangesTab: what is not a changed line', () => {
  it('says how the permissions of a file changed', () => {
    show(task({ diff: 'diff --git a/run.sh b/run.sh\nold mode 100644\nnew mode 100755\n' }))

    expect(within(change('run.sh')).getByText('Permissions changed from 100644 to 100755')).toBeInTheDocument()
  })

  it('says where a file ends without a line break', () => {
    show(task({ diff: 'diff --git a/a b/a\n--- a/a\n+++ b/a\n@@ -1 +1 @@\n-x\n\\ No newline at end of file\n+x\n' }))

    const [removed, added] = [...change('a').querySelectorAll('[data-line]')]
    expect(removed).toHaveTextContent('no line break at the end')
    expect(added).not.toHaveTextContent('no line break at the end')
  })

  it('shows a file that became a link as both of its halves', () => {
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {})
    show(task({
      diff:
        'diff --git a/x b/x\ndeleted file mode 100644\n--- a/x\n+++ /dev/null\n@@ -1 +0,0 @@\n-text\n' +
        'diff --git a/x b/x\nnew file mode 120000\n--- /dev/null\n+++ b/x\n@@ -0,0 +1 @@\n+y\n',
    }))

    expect(screen.getAllByRole('region', { name: 'x' })).toHaveLength(2)
    expect(complaint).not.toHaveBeenCalled()
    complaint.mockRestore()
  })
})

describe('ChangesTab without a change to show', () => {
  it('waits with its judgement while the platform may still record the changes', () => {
    vi.useFakeTimers({ now: Date.parse('2026-12-29T10:00:00Z') })
    show(task(null, { completed_at: '2026-12-29T09:59:30Z' }))
    expect(screen.getByText(/has just ended/)).toBeInTheDocument()

    act(() => void vi.advanceTimersByTime(90_000))

    expect(screen.getByText(/No change was recorded/)).toBeInTheDocument()
    vi.useRealTimers()
  })

  it.each([
    ['the run is still going', { status: 'running' }, /recorded when the run ends/],
    ['the task was cancelled', { status: 'cancelled' }, /cancelled run are not kept/],
    ['the task is a review', { kind: 'review' }, /review changes no files/],
    ['the task has no repository', { repo_url: null }, /works without a repository/],
    ['nothing was recorded', {}, /No change was recorded/],
  ] as [string, Partial<Task>, RegExp][])('says why when %s', (_, over, reason) => {
    show(task(null, over))

    expect(screen.getByText(reason)).toBeInTheDocument()
  })
})
