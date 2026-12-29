/** Added and removed lines, as git platforms write them; nothing where no line changed. */
export function ChangeCounts({ added, removed }: { added: number; removed: number }) {
  if (added + removed === 0) return null
  return (
    <span className="flex-shrink-0 font-mono text-sm tabular-nums">
      <span className="text-good-fg">+{added}</span>{' '}
      <span className="text-bad-fg">−{removed}</span>
    </span>
  )
}
