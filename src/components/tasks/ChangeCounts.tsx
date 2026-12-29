/** Added and removed lines, as git platforms write them; nothing where no line changed. */
export function ChangeCounts({ added, removed }: { added: number; removed: number }) {
  if (added + removed === 0) return null
  return (
    <span className="flex-shrink-0 font-mono text-[11.5px] tabular-nums">
      <span className="text-green-700 dark:text-green-400">+{added}</span>{' '}
      <span className="text-red-700 dark:text-red-400">−{removed}</span>
    </span>
  )
}
