/**
 * The visual language of the system map.
 *
 * The graph carries an ontology — seven entity kinds and four relationship kinds —
 * and a map is only readable if each one is encoded distinctly. Colour alone is
 * not enough: edge kinds also differ in dash pattern, so the structure survives
 * greyscale and colour-blindness.
 */

export type EntityKind =
  | 'repository'
  | 'application'
  | 'service'
  | 'library'
  | 'bom'
  | 'maven_module'
  | 'artifact'
  | 'application'
  | 'external_system'

export type EdgeKind =
  | 'DEPENDS_ON'
  | 'IMPORTS_BOM'
  | 'MANAGES_VERSION'
  | 'CONTAINS'
  | 'PRODUCES_ARTIFACT'
  | 'CALLS_SERVICE'
  | 'CALLS_EXTERNAL'

export interface KindStyle {
  label: string
  color: string
  /** Radius before degree scaling. */
  radius: number
  description: string
}

export const ENTITY_STYLES: Record<string, KindStyle> = {
  application: {
    label: 'Application',
    color: '#0F766E',
    radius: 12,
    description: 'Deployable process — declared by @SpringBootApplication, not inferred from naming',
  },
  service: {
    label: 'Service',
    color: '#2563EB',
    radius: 9,
    description: 'Maven module classified as a service by packaging and naming — see Application for what actually deploys',
  },
  library: {
    label: 'Library',
    color: '#7C3AED',
    radius: 7,
    description: 'Shared code consumed by other modules',
  },
  bom: {
    label: 'BOM',
    color: '#D97706',
    radius: 10,
    description: 'Bill of materials — dictates versions for the modules that import it',
  },
  maven_module: {
    label: 'Module',
    color: '#0891B2',
    radius: 6,
    description: 'Maven module that is neither clearly a service nor a library',
  },
  repository: {
    label: 'Repository',
    color: '#475569',
    radius: 11,
    description: 'Git repository, scanned at one commit',
  },
  artifact: {
    label: 'External',
    color: '#94A3B8',
    radius: 5,
    description: 'Dependency that lives outside this system — not scanned',
  },
  external_system: {
    label: 'Third party',
    color: '#DB2777',
    radius: 8,
    description: 'A system this estate calls but does not build',
  },
}

export interface EdgeStyle {
  label: string
  color: string
  /** SVG stroke-dasharray; empty string is a solid line. */
  dash: string
  width: number
  description: string
}

export const EDGE_STYLES: Record<string, EdgeStyle> = {
  DEPENDS_ON: {
    label: 'depends on',
    color: '#64748B',
    dash: '',
    width: 1.2,
    description: 'A declared Maven dependency',
  },
  IMPORTS_BOM: {
    label: 'imports BOM',
    color: '#D97706',
    dash: '6 3',
    width: 1.6,
    description: 'Imports a bill of materials, inheriting its managed versions',
  },
  MANAGES_VERSION: {
    label: 'manages version',
    color: '#B45309',
    dash: '2 3',
    width: 1.2,
    description: 'A BOM pins the version of this artifact',
  },
  CONTAINS: {
    label: 'contains',
    color: '#CBD5E1',
    dash: '1 4',
    width: 1,
    description: 'Repository holds this module — structural, not a dependency',
  },
  PRODUCES_ARTIFACT: {
    label: 'produces',
    color: '#059669',
    dash: '4 2',
    width: 1.2,
    description: 'Module builds this artifact',
  },
  // Runtime edges are drawn heavier than build-time ones: a service calling
  // another at runtime is a stronger statement about coupling than compiling
  // against it, and the two answer different questions.
  CALLS_SERVICE: {
    label: 'calls',
    // Same hue as the application node: the runtime layer reads as one family,
    // distinct from the build-time edges around it.
    color: '#0F766E',
    dash: '',
    width: 2,
    description: 'Configured to call this service at runtime, resolved through its port',
  },
  CALLS_EXTERNAL: {
    label: 'calls out',
    color: '#DB2777',
    dash: '5 2',
    width: 1.6,
    description: 'Calls a system outside this estate',
  },
}

/**
 * How a dependency's version was determined. `unresolved` is the one worth
 * seeing on a map: the graph could not work out which version actually applies.
 */
export const VERSION_STATE_STYLES: Record<string, { label: string; color: string }> = {
  declared: { label: 'declared', color: '#475569' },
  managed: { label: 'managed by BOM', color: '#D97706' },
  resolved: { label: 'resolved', color: '#16A34A' },
  unresolved: { label: 'unresolved', color: '#DC2626' },
}

export function entityStyle(kind: string): KindStyle {
  return ENTITY_STYLES[kind] ?? ENTITY_STYLES.artifact
}

export function edgeStyle(kind: string): EdgeStyle {
  return EDGE_STYLES[kind] ?? EDGE_STYLES.DEPENDS_ON
}

/** Node radius grows with connectivity, so hubs read as hubs. */
export function nodeRadius(kind: string, degree: number): number {
  const base = entityStyle(kind).radius
  return base + Math.min(9, Math.sqrt(degree) * 1.6)
}
