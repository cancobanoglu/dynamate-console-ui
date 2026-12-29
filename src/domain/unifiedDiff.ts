/**
 * Reads the patch git writes (`git diff`) into files, hunks and numbered lines.
 *
 * Which lines belong to a hunk is decided by the counts in its header, not by how a
 * line begins: a removed `-- comment` stands in the patch as `--- comment`, which looks
 * just like the header of a file.
 */
import type { TaskChanges } from '../types'

export type FileChange = 'added' | 'deleted' | 'renamed' | 'modified'

export interface DiffLine {
  kind: 'context' | 'added' | 'removed'
  /** The line's number before the change; null: it was not there. */
  oldNumber: number | null
  /** The line's number after the change; null: it is no longer there. */
  newNumber: number | null
  text: string
  /** The file ends with this line, and no line break follows it. */
  unterminated?: true
}

export interface DiffHunk {
  oldStart: number
  newStart: number
  /** The function or heading git names after the hunk's position; often empty. */
  section: string
  lines: DiffLine[]
}

export interface ChangedFile {
  path: string
  /** Where a renamed file was before. */
  previousPath: string | null
  change: FileChange
  /** The file's permissions before and after, as git writes them; null: they stayed. */
  permissions: { before: string; after: string } | null
  binary: boolean
  added: number
  removed: number
  hunks: DiffHunk[]
  /** The patch ended in the middle of this file. */
  cutOff: boolean
}

export interface ChangeTotals {
  files: number
  added: number
  removed: number
}

const FILE_HEADER = 'diff --git '
const HUNK_HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/

/** What a run changed, with totals that also hold when its patch was too long to keep whole. */
export function changesOf(changes: TaskChanges): { files: ChangedFile[]; totals: ChangeTotals } {
  const files = parseUnifiedDiff(changes.diff)
  const counted = {
    files: files.length,
    added: files.reduce((sum, file) => sum + file.added, 0),
    removed: files.reduce((sum, file) => sum + file.removed, 0),
  }
  return { files, totals: (changes.truncated && totalsIn(changes.stat)) || counted }
}

export function parseUnifiedDiff(patch: string): ChangedFile[] {
  const files: ChangedFile[] = []
  const lines = patch.split('\n')
  let at = 0
  while (at < lines.length) {
    if (!lines[at].startsWith(FILE_HEADER)) {
      at += 1
      continue
    }
    const { file, next } = readFile(lines, at)
    if (file) files.push(file)
    at = next
  }
  return files
}

/** One file's part of the patch. `file` is null when its name did not arrive whole. */
function readFile(lines: string[], start: number): { file: ChangedFile | null; next: number } {
  const names = { inHeader: lines[start].slice(FILE_HEADER.length), before: '', after: '' }
  let oldMode = ''
  const file = {
    previousPath: null,
    change: 'modified' as FileChange,
    permissions: null as ChangedFile['permissions'],
    binary: false,
    added: 0,
    removed: 0,
    hunks: [] as DiffHunk[],
    cutOff: false,
  }
  let at = start + 1
  while (at < lines.length && !lines[at].startsWith(FILE_HEADER)) {
    const line = lines[at]
    if (HUNK_HEADER.test(line)) {
      const { hunk, next, whole } = readHunk(lines, at)
      file.hunks.push(hunk)
      file.added += hunk.lines.filter((each) => each.kind === 'added').length
      file.removed += hunk.lines.filter((each) => each.kind === 'removed').length
      file.cutOff ||= !whole
      at = next
      continue
    }
    if (line.startsWith('new file')) file.change = 'added'
    else if (line.startsWith('deleted file')) file.change = 'deleted'
    else if (line.startsWith('old mode ')) oldMode = line.slice('old mode '.length)
    else if (line.startsWith('new mode ')) file.permissions = { before: oldMode, after: line.slice('new mode '.length) }
    else if (line.startsWith('rename from ')) names.before = unquoted(line.slice('rename from '.length))
    else if (line.startsWith('rename to ')) {
      file.change = 'renamed'
      names.after = unquoted(line.slice('rename to '.length))
    } else if (line.startsWith('Binary files ') || line === 'GIT binary patch') file.binary = true
    else if (line.startsWith('--- ')) names.before ||= withoutSide(line.slice(4))
    else if (line.startsWith('+++ ')) names.after ||= withoutSide(line.slice(4))
    at += 1
  }
  const path = names.after || names.before || unchangedName(names.inHeader)
  if (!path) return { file: null, next: at }
  const previousPath = file.change === 'renamed' ? names.before : null
  return { file: { ...file, path, previousPath }, next: at }
}

function readHunk(lines: string[], start: number): { hunk: DiffHunk; next: number; whole: boolean } {
  const [, oldStart, oldCount = '1', newStart, newCount = '1', section] = HUNK_HEADER.exec(lines[start])!
  const hunk: DiffHunk = { oldStart: Number(oldStart), newStart: Number(newStart), section, lines: [] }
  let oldNumber = hunk.oldStart
  let newNumber = hunk.newStart
  let oldLeft = Number(oldCount)
  let newLeft = Number(newCount)
  let at = start + 1
  // git's remark on a missing line break can also stand after the last counted line.
  while ((oldLeft > 0 || newLeft > 0 || lines[at]?.startsWith('\\')) && at < lines.length) {
    const sign = lines[at][0]
    const text = lines[at].slice(1)
    if (sign === '+') {
      hunk.lines.push({ kind: 'added', oldNumber: null, newNumber: newNumber++, text })
      newLeft -= 1
    } else if (sign === '-') {
      hunk.lines.push({ kind: 'removed', oldNumber: oldNumber++, newNumber: null, text })
      oldLeft -= 1
    } else if (sign === ' ') {
      hunk.lines.push({ kind: 'context', oldNumber: oldNumber++, newNumber: newNumber++, text })
      oldLeft -= 1
      newLeft -= 1
    } else if (sign === '\\' && hunk.lines.length > 0) {
      hunk.lines[hunk.lines.length - 1].unterminated = true
    } else {
      break // not a line of the file
    }
    at += 1
  }
  return { hunk, next: at, whole: oldLeft === 0 && newLeft === 0 }
}

/** The path in a `---` or `+++` line, without git's `a/` or `b/`; empty where there is no file. */
function withoutSide(name: string): string {
  const path = unquoted(name.replace(/\t$/, ''))
  return path === '/dev/null' ? '' : path.slice(2)
}

/** The name in `a/<name> b/<name>`: all there is for a file without a line to show. */
function unchangedName(header: string): string {
  const half = (header.length - 1) / 2
  const [before, after] = [unquoted(header.slice(0, half)), unquoted(header.slice(half + 1))]
  return before.slice(2) === after.slice(2) ? after.slice(2) : ''
}

/** Git puts a name with other than plain characters in quotes, its bytes as octal escapes. */
function unquoted(name: string): string {
  if (!name.startsWith('"') || !name.endsWith('"')) return name
  const named: Record<string, string> = { t: '\t', n: '\n', r: '\r' }
  const bytes: number[] = []
  const encoder = new TextEncoder()
  for (const [, octal, escaped, plain] of name.slice(1, -1).matchAll(/\\([0-7]{3})|\\(.)|([^\\]+)/g)) {
    if (octal) bytes.push(parseInt(octal, 8))
    else bytes.push(...encoder.encode(plain ?? named[escaped] ?? escaped))
  }
  return new TextDecoder().decode(new Uint8Array(bytes))
}

/** The totals in the last line of `git diff --stat`. */
function totalsIn(stat: string): ChangeTotals | null {
  const files = /(\d+) files? changed/.exec(stat)
  if (!files) return null
  return {
    files: Number(files[1]),
    added: Number(/(\d+) insertions?\(\+\)/.exec(stat)?.[1] ?? 0),
    removed: Number(/(\d+) deletions?\(-\)/.exec(stat)?.[1] ?? 0),
  }
}
