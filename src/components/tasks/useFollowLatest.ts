import { useCallback, useEffect, useRef, useState } from 'react'

const AT_THE_END_PX = 40

/**
 * Keeps a scrolling list at its latest entry while the reader is there, and lets go as
 * soon as they scroll up to read something.
 */
export function useFollowLatest(entries: number, startAtLatest: boolean) {
  const list = useRef<HTMLDivElement>(null)
  const [following, setFollowing] = useState(startAtLatest)

  const goToLatest = useCallback(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
    setFollowing(true)
  }, [])

  const onScroll = useCallback(() => {
    if (!list.current) return
    const { scrollTop, scrollHeight, clientHeight } = list.current
    setFollowing(scrollHeight - scrollTop - clientHeight < AT_THE_END_PX)
  }, [])

  useEffect(() => {
    if (following && list.current) list.current.scrollTop = list.current.scrollHeight
  }, [entries, following])

  return { list, following, onScroll, goToLatest }
}
