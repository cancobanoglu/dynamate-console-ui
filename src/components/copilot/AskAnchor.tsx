import { useMemo, useState } from 'react'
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

  const value = useMemo(
    () => ({
      anchor: claims.length > 0 ? claims[claims.length - 1].anchor : PROJECT_ANCHOR,
      register: (anchor: AskAnchor | null, token: symbol) =>
        setClaims((current) => {
          const without = current.filter((c) => c.token !== token)
          return anchor ? [...without, { token, anchor }] : without
        }),
    }),
    [claims]
  )

  return <AskAnchorContext.Provider value={value}>{children}</AskAnchorContext.Provider>
}
