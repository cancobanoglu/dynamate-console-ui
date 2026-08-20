import { createContext, useContext, useEffect, useMemo } from 'react'

/**
 * What the question is about.
 *
 * The copilot builds a context pack per anchor — the facts about one service,
 * one environment, one change — and hands them to the model before it asks a
 * single tool. Until now the panel could only say "project", so the pack never
 * built and every question started from nothing, even when the user was staring
 * at the one thing they meant.
 *
 * A screen registers what it is showing; the panel reads it. Deliberately not
 * derived from the URL: a selected service or an expanded environment is
 * component state, and that is exactly the selection worth grounding on.
 */
export type AskAnchorKind =
  | 'project'
  | 'service'
  | 'environment'
  | 'release'
  | 'change_set'
  | 'repository'

export interface AskAnchor {
  kind: AskAnchorKind
  /** Id or name — packs resolve either. */
  id?: string
  /** What to call it in the panel, so the grounding is visible rather than implied. */
  label?: string
}

export const PROJECT_ANCHOR: AskAnchor = { kind: 'project' }

export interface AskAnchorClaim {
  token: symbol
  anchor: AskAnchor
}

export const AskAnchorContext = createContext<{
  anchor: AskAnchor
  register: (anchor: AskAnchor | null, token: symbol) => void
}>({ anchor: PROJECT_ANCHOR, register: () => {} })

/** Read what the question is currently about. */
export function useAskAnchor(): AskAnchor {
  return useContext(AskAnchorContext).anchor
}

/**
 * Declare what this screen is showing. Pass `undefined` for the id while nothing
 * is selected — a list of services is not a service.
 */
export function useProvideAskAnchor(kind: AskAnchorKind, id?: string, label?: string) {
  const { register } = useContext(AskAnchorContext)
  const token = useMemo(() => Symbol('ask-anchor'), [])
  useEffect(() => {
    register(id ? { kind, id, label: label ?? id } : null, token)
    return () => register(null, token)
  }, [register, kind, id, label, token])
}
