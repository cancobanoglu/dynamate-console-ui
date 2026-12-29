import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
  type SimulationNodeDatum,
} from 'd3-force'
import { select } from 'd3-selection'
import { zoom as d3Zoom, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { drag as d3Drag } from 'd3-drag'
import { edgeStyle, entityStyle, nodeRadius, VERSION_STATE_STYLES } from './ontology'
import type { GraphEdge, GraphNode } from '../../types'

/** d3-force mutates the objects it is given, so it gets copies, never the query cache. */
interface SimNode extends SimulationNodeDatum {
  id: string
  stable_key: string
  kind: string
  name: string
  qualified_name: string | null
  version: string | null
  external: boolean
  repository_id: string | null
  degree: number
}

interface SimEdge {
  id: string
  kind: string
  source: SimNode | string
  target: SimNode | string
  version: string | null
  version_state: string | null
  scope: string | null
}

export interface GraphCanvasProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedId?: string | null
  highlightIds?: Set<string>
  onSelect: (node: GraphNode | null) => void
  onExpand?: (node: GraphNode) => void
  /** Nodes without edges are hidden by default; they add noise, not information. */
  hideIsolated?: boolean
  /** Paint edges whose version could not be resolved. Off by default: on this data
   *  that is 69% of them, and colouring the majority hides everything else. */
  highlightUnresolved?: boolean
}

export function GraphCanvas({
  nodes,
  edges,
  selectedId,
  highlightIds,
  onSelect,
  onExpand,
  hideIsolated = true,
  highlightUnresolved = false,
}: GraphCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const gRef = useRef<SVGGElement>(null)
  const simRef = useRef<Simulation<SimNode, undefined> | null>(null)
  const [transform, setTransform] = useState<ZoomTransform>(zoomIdentity)
  const [, forceRender] = useState(0)
  const [hovered, setHovered] = useState<string | null>(null)
  const [size, setSize] = useState({ width: 800, height: 560 })

  // Held in refs so attachDrag never needs to re-bind when the parent re-renders.
  // Written from an effect, never during render.
  const onSelectRef = useRef(onSelect)
  const nodeLookupRef = useRef(new Map<string, GraphNode>())
  // The simulation re-renders on every tick, which re-runs the ref callback below;
  // keeping the press position in a ref means it survives that.
  const pressedAtRef = useRef<[number, number] | null>(null)

  // Rebuild only when the graph itself changes — not on every hover or selection.
  const { simNodes, simEdges } = useMemo(() => {
    const degree = new Map<string, number>()
    for (const e of edges) {
      degree.set(e.source, (degree.get(e.source) ?? 0) + 1)
      degree.set(e.target, (degree.get(e.target) ?? 0) + 1)
    }
    const keep = nodes.filter((n) => !hideIsolated || (degree.get(n.id) ?? 0) > 0)
    const keepIds = new Set(keep.map((n) => n.id))
    return {
      simNodes: keep.map((n) => ({
        id: n.id,
        stable_key: n.stable_key,
        kind: n.kind,
        name: n.name,
        qualified_name: n.qualified_name,
        version: n.version,
        external: n.external,
        repository_id: n.repository_id,
        degree: degree.get(n.id) ?? 0,
      })) as SimNode[],
      simEdges: edges
        .filter((e) => keepIds.has(e.source) && keepIds.has(e.target))
        .map((e) => ({
          id: e.id,
          kind: e.kind,
          source: e.source,
          target: e.target,
          version: e.version,
          version_state: e.version_state,
          scope: e.scope,
        })) as SimEdge[],
    }
  }, [nodes, edges, hideIsolated])

  useEffect(() => {
    const element = svgRef.current?.parentElement
    if (!element) return
    const observer = new ResizeObserver(([entry]) => {
      setSize({
        width: Math.max(320, entry.contentRect.width),
        height: Math.max(360, entry.contentRect.height),
      })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (simNodes.length === 0) return
    const simulation = forceSimulation<SimNode>(simNodes)
      .force(
        'link',
        forceLink<SimNode, SimEdge>(simEdges)
          .id((d) => d.id)
          // Hub-heavy graphs collapse into a hairball with a uniform distance;
          // giving well-connected pairs more room keeps clusters legible.
          .distance((l) => 55 + Math.min(110, ((l.source as SimNode).degree + (l.target as SimNode).degree) * 1.4))
          .strength(0.22)
      )
      // Hubs push harder than leaves, which is what pulls the clusters apart
      // instead of letting everything collapse onto the highest-degree node.
      .force('charge', forceManyBody<SimNode>().strength((d) => -260 - d.degree * 26).distanceMax(600))
      .force('center', forceCenter(size.width / 2, size.height / 2))
      .force('collide', forceCollide<SimNode>((d) => nodeRadius(d.kind, d.degree) + 14))
      .force('x', forceX(size.width / 2).strength(0.015))
      .force('y', forceY(size.height / 2).strength(0.02))
      .alphaDecay(0.035)

    simulation.on('tick', () => forceRender((n) => n + 1))
    simRef.current = simulation
    return () => {
      simulation.stop()
      simRef.current = null
    }
  }, [simNodes, simEdges, size.width, size.height])

  useEffect(() => {
    if (!svgRef.current) return
    const svg = select(svgRef.current)
    const behaviour = d3Zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.15, 4])
      // The map is embedded in a scrollable page. A bare wheel must scroll the page
      // through it, or the graph becomes a trap the reader cannot get past; zooming
      // asks for a modifier. Dragging to pan is unaffected.
      .filter((event: WheelEvent | MouseEvent) =>
        event.type !== 'wheel' || event.ctrlKey || event.metaKey
      )
      .on('zoom', (event) => setTransform(event.transform))
    svg.call(behaviour)
    return () => {
      svg.on('.zoom', null)
    }
  }, [])

  // Dragging pins a node: the simulation keeps running around it.
  //
  // d3-drag swallows mousedown/mouseup, so a plain React onClick on the node never
  // fires. Selection is therefore decided here: if the pointer barely moved between
  // press and release, it was a click, not a drag.
  const CLICK_SLOP_PX = 4
  const attachDrag = useCallback(
    (element: SVGGElement | null, node: SimNode) => {
      if (!element) return
      select(element).call(
        d3Drag<SVGGElement, unknown>()
          .on('start', (event) => {
            pressedAtRef.current = [event.x, event.y]
            if (!event.active) simRef.current?.alphaTarget(0.25).restart()
            node.fx = node.x
            node.fy = node.y
          })
          .on('drag', (event) => {
            node.fx = event.x
            node.fy = event.y
          })
          .on('end', (event) => {
            if (!event.active) simRef.current?.alphaTarget(0)
            node.fx = null
            node.fy = null
            const pressedAt = pressedAtRef.current
            const moved =
              pressedAt === null
                ? Infinity
                : Math.hypot(event.x - pressedAt[0], event.y - pressedAt[1])
            pressedAtRef.current = null
            if (moved <= CLICK_SLOP_PX) {
              onSelectRef.current(nodeLookupRef.current.get(node.id) ?? null)
            }
          })
      )
    },
    []
  )

  const neighbours = useMemo(() => {
    const focus = hovered ?? selectedId
    if (!focus) return null
    const set = new Set<string>([focus])
    for (const e of simEdges) {
      const s = typeof e.source === 'string' ? e.source : e.source.id
      const t = typeof e.target === 'string' ? e.target : e.target.id
      if (s === focus) set.add(t)
      if (t === focus) set.add(s)
    }
    return set
  }, [hovered, selectedId, simEdges])

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes])

  useEffect(() => {
    onSelectRef.current = onSelect
    nodeLookupRef.current = nodeById
  }, [onSelect, nodeById])

  // Labelling 250 nodes at once is noise, not information. Only the hubs carry a
  // permanent label; everything else earns one by being hovered, selected, searched
  // for, or zoomed into.
  const hubThreshold = useMemo(() => {
    if (simNodes.length <= 40) return 0
    const degrees = simNodes.map((n) => n.degree).sort((a, b) => b - a)
    return degrees[Math.min(degrees.length - 1, 14)] ?? 0
  }, [simNodes])

  if (simNodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-base text-text-secondary">
        Nothing to draw with the current filters.
      </div>
    )
  }

  return (
    <svg
      ref={svgRef}
      width="100%"
      height="100%"
      viewBox={`0 0 ${size.width} ${size.height}`}
      className="touch-none select-none"
      // Only a click on the empty canvas clears the selection. Without this check the
      // click bubbling up from a node undoes the selection that d3-drag just made.
      onClick={(event) => {
        if (event.target === event.currentTarget) onSelect(null)
      }}
    >
      <defs>
        <marker
          id="sysmap-arrow"
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
        </marker>
      </defs>

      <g ref={gRef} transform={transform.toString()}>
        {simEdges.map((edge) => {
          const source = edge.source as SimNode
          const target = edge.target as SimNode
          if (!source?.x || !target?.x) return null
          const style = edgeStyle(edge.kind)
          const dimmed = neighbours ? !(neighbours.has(source.id) && neighbours.has(target.id)) : false
          const unresolved = highlightUnresolved && edge.version_state === 'unresolved'
          return (
            <line
              key={edge.id}
              x1={source.x}
              y1={source.y}
              x2={target.x}
              y2={target.y}
              stroke={unresolved ? VERSION_STATE_STYLES.unresolved.color : style.color}
              strokeWidth={style.width}
              strokeDasharray={style.dash || undefined}
              opacity={dimmed ? 0.06 : unresolved ? 0.9 : 0.32}
              markerEnd="url(#sysmap-arrow)"
              color={style.color}
            />
          )
        })}

        {simNodes.map((node) => {
          if (node.x == null || node.y == null) return null
          const style = entityStyle(node.kind)
          const radius = nodeRadius(node.kind, node.degree)
          const dimmed = neighbours ? !neighbours.has(node.id) : false
          const isSelected = selectedId === node.id
          const isSearchHit = highlightIds?.has(node.id)
          const focused = isSelected || hovered === node.id || Boolean(isSearchHit)
          const showLabel =
            focused ||
            (!dimmed && (node.degree >= hubThreshold || transform.k > 1.4))
          return (
            <g
              key={node.id}
              ref={(el) => attachDrag(el, node)}
              transform={`translate(${node.x},${node.y})`}
              opacity={dimmed ? 0.12 : 1}
              className="cursor-pointer"
              onDoubleClick={(event) => {
                event.stopPropagation()
                const full = nodeById.get(node.id)
                if (full) onExpand?.(full)
              }}
              onMouseEnter={() => setHovered(node.id)}
              onMouseLeave={() => setHovered(null)}
            >
              {(isSelected || isSearchHit) && (
                <circle
                  r={radius + 5}
                  fill="none"
                  stroke={isSelected ? 'var(--color-text-primary)' : 'var(--color-status-waiting)'}
                  strokeWidth={2}
                />
              )}
              <circle
                r={radius}
                fill={style.color}
                // External artifacts are hollow: they are references, not code we hold.
                fillOpacity={node.external ? 0.15 : 0.85}
                stroke={style.color}
                strokeWidth={node.external ? 1.5 : 0}
                strokeDasharray={node.external ? '2 2' : undefined}
              />
              {showLabel && (
                <>
                  <text
                    y={radius + 14}
                    textAnchor="middle"
                    className="pointer-events-none"
                    stroke="var(--color-canvas)"
                    strokeWidth={3}
                    paintOrder="stroke"
                    style={{ fontSize: 12, fontWeight: focused ? 700 : 600, fill: 'var(--color-text-primary)' }}
                  >
                    {node.name.length > 30 ? `${node.name.slice(0, 30)}…` : node.name}
                  </text>
                  {node.version && focused && (
                    <text
                      y={radius + 28}
                      textAnchor="middle"
                      className="pointer-events-none"
                      stroke="var(--color-canvas)"
                      strokeWidth={3}
                      paintOrder="stroke"
                      style={{ fontSize: 12, fill: 'var(--color-text-muted)' }}
                    >
                      {node.version}
                    </text>
                  )}
                </>
              )}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
