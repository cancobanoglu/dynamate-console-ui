import { useCallback, useMemo, useState } from 'react'
import {
  AskAnchorContext,
  PROJECT_ANCHOR,
  type AskAnchor,
  type AskAnchorClaim,
} from './askAnchorContext'

/** Holds whatever the screens below have claimed as the subject of a question. */
export function AskAnchorProvider({ children }: { children: React.ReactNode }) {
  // Keyed by the registering component so a screen unmounting cannot clear an
  // anchor another screen has since set. The last claim wins: a detail view
  // rendered inside a list is the more specific answer.
  const [claims, setClaims] = useState<AskAnchorClaim[]>([])

  // Stable identity. A screen's effect depends on `register`, so rebuilding it
  // whenever a claim landed made the effect re-run, register again, and change
  // `claims` again — a loop that never settled, and it took a screen going blank
  // to surface it.
  const register = useCallback((anchor: AskAnchor | null, token: symbol) => {
    setClaims((current) => {
      const without = current.filter((c) => c.token !== token)
      if (!anchor) {
        return without.length === current.length ? current : without
      }
      const existing = current.find((c) => c.token === token)
      // Re-registering the same thing must return the same array, or the context
      // value changes for no reason on every render.
      if (
        existing &&
        existing.anchor.kind === anchor.kind &&
        existing.anchor.id === anchor.id &&
        existing.anchor.label === anchor.label
      ) {
        return current
      }
      return [...without, { token, anchor }]
    })
  }, [])

  const value = useMemo(
    () => ({
      anchor: claims.length > 0 ? claims[claims.length - 1].anchor : PROJECT_ANCHOR,
      register,
    }),
    [claims, register]
  )

  return <AskAnchorContext.Provider value={value}>{children}</AskAnchorContext.Provider>
}
