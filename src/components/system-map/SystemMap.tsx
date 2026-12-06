import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Crosshair, Info, Layers, Radar, Search, X } from 'lucide-react'
import { graphApi, systemApi } from '../../lib/api'
import { cn } from '../../lib/utils'
import { EvidenceBadge } from '../evidence/EvidenceBadge'
import { GraphCanvas } from './GraphCanvas'
import {
  EDGE_STYLES,
  ENTITY_STYLES,
  VERSION_STATE_STYLES,
  edgeStyle,
  entityStyle,
} from './ontology'
import type { GraphEdge, GraphNode, SystemEntity } from '../../types'

const ALL_ENTITY_KINDS = Object.keys(ENTITY_STYLES)
const ALL_EDGE_KINDS = Object.keys(EDGE_STYLES)

export interface SystemMapProps {
  projectId: string
}

export function SystemMap({ projectId }: SystemMapProps) {
  const [entityKinds, setEntityKinds] = useState<Set<string>>(new Set(ALL_ENTITY_KINDS))
  // CONTAINS is structural rather than a dependency; on by default it dominates
  // the picture without saying much about how the system actually couples.
  const [edgeKinds, setEdgeKinds] = useState<Set<string>>(
    new Set(ALL_EDGE_KINDS.filter((k) => k !== 'CONTAINS'))
  )
  const [includeExternal, setIncludeExternal] = useState(false)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<GraphNode | null>(null)
  const [focus, setFocus] = useState<{ key: string; name: string } | null>(null)
  const [showLegend, setShowLegend] = useState(false)
  const [highlightUnresolved, setHighlightUnresolved] = useState(false)

  const { data: stats } = useQuery({
    queryKey: ['graph', projectId, 'stats'],
    queryFn: () => graphApi.stats(projectId),
    staleTime: 60_000,
  })

  // The whole graph is drawn only when it is asked for. Four hundred nodes
  // rendered before anyone has asked a question is not an answer — it is the
  // reason people said they looked at this and understood nothing. Focus on
  // something, or press "Draw everything" deliberately.
  const [drawAll, setDrawAll] = useState(false)
  const showing = Boolean(focus) || drawAll

  const graphQuery = useQuery({
    queryKey: ['graph', projectId, focus?.key ?? 'all', [...edgeKinds].sort().join(), includeExternal],
    queryFn: () =>
      focus
        ? graphApi.neighbors(projectId, {
            seeds: focus.key,
            depth: 2,
            direction: 'both',
            edge_kinds: [...edgeKinds].join(','),
          })
        : graphApi.get(projectId, {
            edge_kinds: [...edgeKinds].join(','),
            include_external: includeExternal,
          }),
    enabled: showing,
    staleTime: 30_000,
  })

  const graph = graphQuery.data

  // Entity-kind filtering happens client-side so toggling a chip does not refetch.
  const { nodes, edges } = useMemo(() => {
    if (!graph) return { nodes: [] as GraphNode[], edges: [] as GraphEdge[] }
    const keptNodes = graph.nodes.filter(
      (n) => entityKinds.has(n.kind) && (includeExternal || !n.external)
    )
    const ids = new Set(keptNodes.map((n) => n.id))
    return {
      nodes: keptNodes,
      edges: graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target)),
    }
  }, [graph, entityKinds, includeExternal])

  // Asked of the backend, not of what is already drawn: before anything is
  // drawn there are no nodes to match against. This is the endpoint the old
  // "Query results" panel called — it becomes the way into the graph rather
  // than a second list beside it.
  const candidates = useQuery({
    queryKey: ['system-query', projectId, search.trim()],
    queryFn: () => systemApi.query(projectId, { query: search.trim(), max_depth: 1 }),
    enabled: !showing && search.trim().length > 1,
    staleTime: 30_000,
  })

  const searchHits = useMemo(() => {
    const needle = search.trim().toLowerCase()
    if (needle.length < 2) return undefined
    return new Set(
      nodes
        .filter(
          (n) =>
            n.name.toLowerCase().includes(needle) ||
            (n.qualified_name ?? '').toLowerCase().includes(needle)
        )
        .map((n) => n.id)
    )
  }, [nodes, search])

  const selectedEdges = useMemo(() => {
    if (!selected) return []
    return edges.filter((e) => e.source === selected.id || e.target === selected.id)
  }, [edges, selected])

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  const unresolvedCount = stats?.version_states?.unresolved ?? 0
  const dependencyEdgeCount = Object.values(stats?.version_states ?? {}).reduce((a, b) => a + b, 0)

  function toggle(set: Set<string>, key: string, apply: (next: Set<string>) => void) {
    const next = new Set(set)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    apply(next)
  }

  return (
    <div className="space-y-3">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            className="input pl-9"
            placeholder={showing ? "Highlight by name or coordinate…" : "Search for a component to draw…"}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {showing && (
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setFocus(null)
              setDrawAll(false)
              setSelected(null)
            }}
          >
            <X size={12} />
            {focus ? `Exit focus: ${focus.name}` : 'Clear'}
          </button>
        )}
        <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-text-secondary">
          <input
            type="checkbox"
            checked={includeExternal}
            onChange={(e) => setIncludeExternal(e.target.checked)}
          />
          External deps
          {stats && <span className="text-text-muted">({stats.external_entities})</span>}
        </label>
        {unresolvedCount > 0 && (
          <button
            type="button"
            onClick={() => setHighlightUnresolved((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
              highlightUnresolved
                ? 'border-red-300 bg-red-50 text-red-700'
                : 'border-border bg-bg/50 text-text-secondary hover:border-red-200'
            )}
            title="Dependencies whose effective version the scan could not determine"
          >
            <AlertTriangle size={11} />
            {unresolvedCount} unresolved
            <span className="text-text-muted">
              ({Math.round((unresolvedCount / Math.max(1, dependencyEdgeCount)) * 100)}%)
            </span>
          </button>
        )}
        <button
          className="btn btn-secondary btn-sm"
          onClick={() => setShowLegend((v) => !v)}
          title="Ontology legend"
        >
          <Info size={12} />
          Legend
        </button>
      </div>

      {/* Kind filters — the ontology, as controls */}
      <div className="flex flex-wrap gap-1.5">
        {ALL_ENTITY_KINDS.map((kind) => {
          const style = entityStyle(kind)
          const count = stats?.entities_by_kind[kind] ?? 0
          const on = entityKinds.has(kind)
          if (count === 0) return null
          return (
            <button
              key={kind}
              type="button"
              onClick={() => toggle(entityKinds, kind, setEntityKinds)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                on ? 'border-border-strong bg-surface text-text-primary' : 'border-border bg-bg/50 text-text-muted'
              )}
              title={style.description}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: on ? style.color : 'transparent', border: `1.5px solid ${style.color}` }}
              />
              {style.label}
              <span className="text-text-muted">{count}</span>
            </button>
          )
        })}
        <span className="mx-1 w-px bg-border" />
        {ALL_EDGE_KINDS.map((kind) => {
          const count = stats?.edges_by_kind[kind] ?? 0
          if (count === 0) return null
          const style = edgeStyle(kind)
          const on = edgeKinds.has(kind)
          return (
            <button
              key={kind}
              type="button"
              onClick={() => toggle(edgeKinds, kind, setEdgeKinds)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition',
                on ? 'border-border-strong bg-surface text-text-primary' : 'border-border bg-bg/50 text-text-muted'
              )}
              title={style.description}
            >
              <svg width="14" height="6" className="shrink-0">
                <line
                  x1="0" y1="3" x2="14" y2="3"
                  stroke={on ? style.color : 'var(--color-border-strong)'}
                  strokeWidth={style.width + 0.4}
                  strokeDasharray={style.dash || undefined}
                />
              </svg>
              {style.label}
              <span className="text-text-muted">{count}</span>
            </button>
          )
        })}
      </div>

      {!showing && search.trim().length > 1 && (
        <div className="rounded-lg border border-border bg-surface p-2">
          {candidates.isLoading ? (
            <p className="px-2 py-1.5 text-[12.5px] text-text-muted">Looking…</p>
          ) : (candidates.data?.nodes?.length ?? 0) === 0 ? (
            <p className="px-2 py-1.5 text-[12.5px] text-text-muted">
              Nothing in the snapshot matches “{search.trim()}”.
            </p>
          ) : (
            <ul className="max-h-[220px] overflow-y-auto">
              {candidates.data.nodes.slice(0, 20).map((node: SystemEntity) => (
                <li key={node.id}>
                  <button
                    className="flex w-full items-baseline gap-2 rounded px-2 py-1.5 text-left hover:bg-surface-muted"
                    onClick={() => setFocus({ key: node.stable_key, name: node.name })}
                  >
                    <span className="text-[13px] font-medium text-text-primary">{node.name}</span>
                    <span className="font-mono text-[11px] text-text-muted">{node.kind}</span>
                    <span className="truncate font-mono text-[11px] text-text-muted">
                      {node.qualified_name}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="relative flex gap-3">
        {/* Canvas */}
        <div className="relative h-[min(72vh,780px)] min-h-[520px] flex-1 overflow-hidden rounded-lg border border-border bg-canvas">
          {graphQuery.isLoading ? (
            <div className="flex h-full items-center justify-center text-[13px] text-text-muted">
              <Radar size={14} className="mr-2 animate-pulse" />
              Loading the graph…
            </div>
          ) : graphQuery.isError ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-[13px] text-text-muted">
              No published snapshot yet — run a scan, and the map draws itself from it.
            </div>
          ) : !showing ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <Search size={20} className="text-text-muted" />
              <div>
                <p className="text-[14px] font-medium text-text-primary">
                  What do you want to see?
                </p>
                <p className="mx-auto mt-1 max-w-[46ch] text-[12.5px] text-text-muted">
                  Search above and pick a component — the graph draws its neighbourhood.
                  {stats?.entities_by_kind && (
                    <> There are {Object.values(stats.entities_by_kind).reduce((a, b) => a + b, 0)} to
                    choose from.</>
                  )}
                </p>
              </div>
              <button className="btn btn-secondary btn-sm" onClick={() => setDrawAll(true)}>
                Draw everything anyway
              </button>
            </div>
          ) : (
            <GraphCanvas
              nodes={nodes}
              edges={edges}
              selectedId={selected?.id ?? null}
              highlightIds={searchHits}
              highlightUnresolved={highlightUnresolved}
              onSelect={setSelected}
              onExpand={(node) => {
                setFocus({ key: node.stable_key, name: node.name })
                setSelected(node)
              }}
            />
          )}

          <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-text-muted">
            {nodes.length} nodes · {edges.length} edges
            {graph?.truncated && <span className="text-amber-600"> · truncated</span>}
            <span className="ml-2 opacity-70">⌘/ctrl + scroll to zoom · drag to move · double-click to focus</span>
          </div>

          {showLegend && <Legend onClose={() => setShowLegend(false)} />}
        </div>

        {/* Detail */}
        {selected && (
          <NodeDetail
            node={selected}
            edges={selectedEdges}
            nodeById={nodeById}
            onClose={() => setSelected(null)}
            onFocus={() => setFocus({ key: selected.stable_key, name: selected.name })}
          />
        )}
      </div>
    </div>
  )
}

function Legend({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute right-3 top-3 w-56 rounded-lg border border-border bg-surface/95 p-3 shadow-sm backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">Ontology</p>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary">
          <X size={12} />
        </button>
      </div>
      <ul className="space-y-1">
        {Object.entries(ENTITY_STYLES).map(([kind, style]) => (
          <li key={kind} className="flex items-center gap-2 text-[11px] text-text-secondary">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: style.color }} />
            {style.label}
          </li>
        ))}
      </ul>
      <div className="my-2 h-px bg-border" />
      <ul className="space-y-1">
        {Object.entries(EDGE_STYLES).map(([kind, style]) => (
          <li key={kind} className="flex items-center gap-2 text-[11px] text-text-secondary">
            <svg width="16" height="6" className="shrink-0">
              <line
                x1="0" y1="3" x2="16" y2="3"
                stroke={style.color}
                strokeWidth={style.width + 0.4}
                strokeDasharray={style.dash || undefined}
              />
            </svg>
            {style.label}
          </li>
        ))}
      </ul>
      <div className="my-2 h-px bg-border" />
      <p className="text-[10px] leading-relaxed text-text-secondary">
        Hollow nodes live outside this system. Node size grows with how many things
        connect to it.
      </p>
    </div>
  )
}

function NodeDetail({
  node,
  edges,
  nodeById,
  onClose,
  onFocus,
}: {
  node: GraphNode
  edges: GraphEdge[]
  nodeById: Map<string, GraphNode>
  onClose: () => void
  onFocus: () => void
}) {
  const style = entityStyle(node.kind)
  const incoming = edges.filter((e) => e.target === node.id)
  const outgoing = edges.filter((e) => e.source === node.id)

  return (
    <aside className="h-[min(72vh,780px)] min-h-[520px] w-[320px] shrink-0 overflow-y-auto rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: style.color }} />
            <span className="text-[11px] font-medium text-text-muted">{style.label}</span>
          </div>
          <p className="mt-0.5 break-words text-[14px] font-semibold text-text-primary">{node.name}</p>
        </div>
        <button onClick={onClose} className="text-text-muted hover:text-text-primary">
          <X size={14} />
        </button>
      </div>

      <dl className="space-y-1.5 text-[12px]">
        {node.qualified_name && (
          <Row label="Coordinate">
            <code className="break-all text-[11px]">{node.qualified_name}</code>
          </Row>
        )}
        {node.version && <Row label="Version"><code className="text-[11px]">{node.version}</code></Row>}
        {node.path && <Row label="Path"><code className="break-all text-[11px]">{node.path}</code></Row>}
        <Row label="Evidence"><EvidenceBadge value={node.class} /></Row>
        {node.external && (
          <Row label="Scope">
            <span className="text-text-muted">External — referenced, not scanned</span>
          </Row>
        )}
      </dl>

      <button className="btn btn-secondary btn-sm mt-3 w-full" onClick={onFocus}>
        <Crosshair size={12} />
        Focus on this node
      </button>

      <EdgeList title="Used by" items={incoming} otherSide="source" nodeById={nodeById} />
      <EdgeList title="Depends on" items={outgoing} otherSide="target" nodeById={nodeById} />
    </aside>
  )
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="w-20 shrink-0 text-text-muted">{label}</dt>
      <dd className="min-w-0 flex-1 text-text-secondary">{children}</dd>
    </div>
  )
}

function EdgeList({
  title,
  items,
  otherSide,
  nodeById,
}: {
  title: string
  items: GraphEdge[]
  otherSide: 'source' | 'target'
  nodeById: Map<string, GraphNode>
}) {
  if (items.length === 0) return null
  return (
    <div className="mt-4">
      <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
        <Layers size={11} />
        {title} ({items.length})
      </p>
      <ul className="space-y-1">
        {items.slice(0, 40).map((edge) => {
          const other = nodeById.get(edge[otherSide])
          const state = edge.version_state ? VERSION_STATE_STYLES[edge.version_state] : null
          return (
            <li key={edge.id} className="rounded border border-border bg-bg/40 px-2 py-1.5 text-[11px]">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-text-secondary">{other?.name ?? '—'}</span>
                <span className="shrink-0 text-text-muted">{edgeStyle(edge.kind).label}</span>
              </div>
              {(edge.version || state) && (
                <div className="mt-0.5 flex items-center gap-1.5">
                  {edge.version && <code className="text-[10px] text-text-muted">{edge.version}</code>}
                  {state && (
                    <span className="text-[10px] font-medium" style={{ color: state.color }}>
                      {state.label}
                    </span>
                  )}
                  {edge.declaration_count > 1 && (
                    <span className="text-[10px] text-text-muted">
                      ×{edge.declaration_count} declarations
                    </span>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
