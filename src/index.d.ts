export type Status = 'default' | 'success' | 'running' | 'failed' | 'muted'
export interface Route {
  label: string
  to?: string[]
}
export interface GraphNode {
  id: string
  label?: string
  status?: Status
  dependsOn?: string[]
  routes?: Route[]
}
export interface Graph {
  title?: string
  nodes: GraphNode[]
  edges?: Array<{ from: string; to: string; label?: string }>
}
export interface Options {
  columnGap?: number
  rowGap?: number
  padding?: number
}
export interface PlacedNode {
  id: string
  label: string
  rows: Required<Route>[]
  rank: number
  x: number
  y: number
  width: number
  height: number
  root: boolean
  shared: boolean
  status: Status
}
export interface PlacedEdge {
  from: string
  to: string
  row: number
  points: [number, number][]
}
export interface Scene {
  title: string
  width: number
  height: number
  nodes: PlacedNode[]
  edges: PlacedEdge[]
}
export interface Selection {
  id: string
  label: string
  row: number
  route: string | null
  targets: string[]
  sources: string[]
}
export interface View {
  svg: SVGSVGElement
  fit(): void
  zoom(factor: number): void
  select(id: string | null, row?: number): void
  destroy(): void
}
export function layout(graph: Graph, options?: Options): Scene
export function renderSVG(graph: Graph, options?: Options): string
export function renderHTML(graph: Graph, options?: Options & { lang?: 'zh' | 'en' }): string
export function mount(
  container: Element,
  graph: Graph,
  options?: Options & { onSelect?: (selection: Selection | null) => void },
): View
