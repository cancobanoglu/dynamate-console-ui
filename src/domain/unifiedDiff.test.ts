import { describe, expect, it } from 'vitest'
import { changesOf, parseUnifiedDiff } from './unifiedDiff'

/** Real `git diff` output, section by section. */
const TWO_HUNKS = `diff --git a/src/a.txt b/src/a.txt
index 5f6ed6e..1be8c6a 100644
--- a/src/a.txt
+++ b/src/a.txt
@@ -1,5 +1,5 @@
 bir
-iki
+IKI
 uc
 dort
 bes
@@ -9,4 +9,5 @@ sekiz
 dokuz
 on
 onbir
+yeni
 oniki
`
const DELETED_SQL_COMMENT = `diff --git a/q.sql b/q.sql
index 7dfa039..707b1d1 100644
--- a/q.sql
+++ b/q.sql
@@ -1,3 +1,2 @@
 select 1;
--- eski yorum
 select 2;
`
const RENAMED = `diff --git a/eski.md b/docs/yeni.md
similarity index 100%
rename from eski.md
rename to docs/yeni.md
`
const ADDED_WITH_TURKISH_NAME = `diff --git "a/docs/\\303\\266zet notu.md" "b/docs/\\303\\266zet notu.md"
new file mode 100644
index 0000000..e995d8e
--- /dev/null
+++ "b/docs/\\303\\266zet notu.md"\t
@@ -0,0 +1 @@
+merhaba
`
const DELETED = `diff --git a/sil.txt b/sil.txt
deleted file mode 100644
index 35dd18a..0000000
--- a/sil.txt
+++ /dev/null
@@ -1 +0,0 @@
-gidecek
`
const BINARY = `diff --git a/resim.png b/resim.png
index 8352675..1592e5c 100644
Binary files a/resim.png and b/resim.png differ
`
const EMPTY_FILE_WITH_SPACES = `diff --git a/bos dosya.txt b/bos dosya.txt
new file mode 100644
index 0000000..e69de29
`
const MADE_EXECUTABLE = `diff --git a/run.sh b/run.sh
old mode 100644
new mode 100755
`
const NEWLINE_ADDED_AT_THE_END = `diff --git a/son.txt b/son.txt
index 9079831..3cfc370 100644
--- a/son.txt
+++ b/son.txt
@@ -1 +1 @@
-son satir
\\ No newline at end of file
+son satir
`

const only = (patch: string) => {
  const files = parseUnifiedDiff(patch)
  expect(files).toHaveLength(1)
  return files[0]
}

describe('parseUnifiedDiff', () => {
  it('reads nothing from an empty patch', () => {
    expect(parseUnifiedDiff('')).toEqual([])
  })

  it('names each changed file and counts its added and removed lines', () => {
    const files = parseUnifiedDiff(TWO_HUNKS + DELETED + RENAMED)

    expect(files.map((file) => [file.path, file.change, file.added, file.removed])).toEqual([
      ['src/a.txt', 'modified', 2, 1],
      ['sil.txt', 'deleted', 0, 1],
      ['docs/yeni.md', 'renamed', 0, 0],
    ])
  })

  it('numbers every line as it stands in the old and in the new file', () => {
    const [first, second] = only(TWO_HUNKS).hunks

    expect(first.lines.slice(0, 4)).toEqual([
      { kind: 'context', oldNumber: 1, newNumber: 1, text: 'bir' },
      { kind: 'removed', oldNumber: 2, newNumber: null, text: 'iki' },
      { kind: 'added', oldNumber: null, newNumber: 2, text: 'IKI' },
      { kind: 'context', oldNumber: 3, newNumber: 3, text: 'uc' },
    ])
    expect(second.lines.at(-1)).toEqual({ kind: 'context', oldNumber: 12, newNumber: 13, text: 'oniki' })
  })

  it('keeps what git says about where a hunk is', () => {
    expect(only(TWO_HUNKS).hunks.map((hunk) => [hunk.oldStart, hunk.newStart, hunk.section])).toEqual([
      [1, 1, ''],
      [9, 9, 'sekiz'],
    ])
  })

  it('counts a removed line that itself begins with two dashes', () => {
    const file = only(DELETED_SQL_COMMENT)

    expect(file.removed).toBe(1)
    expect(file.hunks[0].lines[1]).toMatchObject({ kind: 'removed', text: '-- eski yorum' })
  })

  it('tells where a renamed file came from', () => {
    expect(only(RENAMED)).toMatchObject({ change: 'renamed', path: 'docs/yeni.md', previousPath: 'eski.md' })
  })

  it('reads a file name git wrote with escapes', () => {
    expect(only(ADDED_WITH_TURKISH_NAME)).toMatchObject({ change: 'added', path: 'docs/özet notu.md', added: 1 })
  })

  it('knows a binary file, which has no lines to show', () => {
    expect(only(BINARY)).toMatchObject({ path: 'resim.png', binary: true, hunks: [] })
  })

  it('names a file that has no lines at all, even with spaces in its name', () => {
    expect(only(EMPTY_FILE_WITH_SPACES)).toMatchObject({ path: 'bos dosya.txt', change: 'added', hunks: [] })
  })

  it('keeps a file of which only the permissions changed', () => {
    expect(only(MADE_EXECUTABLE)).toMatchObject({ path: 'run.sh', change: 'modified', added: 0, removed: 0 })
  })

  it("does not take git's remark about the last newline for a line of the file", () => {
    const file = only(NEWLINE_ADDED_AT_THE_END)

    expect(file.hunks[0].lines.map((line) => line.kind)).toEqual(['removed', 'added'])
  })

  it('shows what arrived of a file in which the patch was cut off, and says so', () => {
    const cut = TWO_HUNKS.slice(0, TWO_HUNKS.indexOf(' uc'))
    const [whole, half] = parseUnifiedDiff(DELETED + cut)

    expect(whole.cutOff).toBe(false)
    expect(half).toMatchObject({ path: 'src/a.txt', cutOff: true, added: 1, removed: 1 })
  })

  it('leaves out a file whose name was cut off', () => {
    expect(parseUnifiedDiff(`${DELETED}diff --git a/src/uzun-ad.ts b/src/uz`).map((file) => file.path)).toEqual([
      'sil.txt',
    ])
  })
})

describe('changesOf', () => {
  it('adds up what the files changed', () => {
    const { files, totals } = changesOf({ base: 'main', stat: '', diff: TWO_HUNKS + DELETED, truncated: false })

    expect(files).toHaveLength(2)
    expect(totals).toEqual({ files: 2, added: 2, removed: 2 })
  })

  it("takes the totals from git's own summary when the patch was cut", () => {
    const stat = ' a.ts | 9 ++-\n 41 files changed, 1204 insertions(+), 1 deletion(-)'

    expect(changesOf({ base: 'main', stat, diff: DELETED, truncated: true }).totals).toEqual({
      files: 41,
      added: 1204,
      removed: 1,
    })
  })

  it('reads a summary that has only one side', () => {
    const stat = ' a.ts | 9 +++\n 1 file changed, 9 insertions(+)'

    expect(changesOf({ base: 'main', stat, diff: DELETED, truncated: true }).totals).toEqual({
      files: 1,
      added: 9,
      removed: 0,
    })
  })
})
