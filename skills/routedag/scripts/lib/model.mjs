// Normalize the three input forms into rows with a shared exit port.
function object(value, path) {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw new TypeError(path + ' must be an object')
  return value
}
function list(value, path) {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new TypeError(path + ' must be an array')
  return value
}
function string(value, path, limit = 1024) {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > limit ||
    /[\u0000-\u001f\uFFFE\uFFFF]/u.test(value) ||
    /[\uD800-\uDFFF]/u.test(value)
  )
    throw new TypeError(
      path + ' must be non-empty single-line text (up to ' + limit + ' characters)',
    )
  return value
}
export function normalize(graph) {
  object(graph, 'graph')
  const title = string(graph.title === undefined ? 'Dependency graph' : graph.title, 'title')
  const input = list(graph.nodes, 'nodes')
  if (!input.length || input.length > 3000) throw new RangeError('Expected 1 to 3000 nodes')
  const index = new Map()
  const nodes = input.map((v, i) => {
    const path = 'nodes[' + i + ']'
    const node = object(v, path)
    const id = string(node.id, path + '.id', 128)
    if (index.has(id)) throw new Error('Duplicate node ID: ' + id)
    const label = node.label === undefined ? id : string(node.label, path + '.label')
    const status = node.status === undefined ? 'default' : node.status
    if (!['default', 'success', 'running', 'failed', 'muted'].includes(status))
      throw new TypeError('Invalid status at ' + path)
    const record = { id, label, status, rows: [], incoming: [], outgoing: [], rank: 0 }
    index.set(id, record)
    return record
  })
  function find(id, path) {
    const n = index.get(string(id, path, 128))
    if (!n) throw new Error('Unknown node "' + id + '" at ' + path)
    return n
  }
  const edges = []
  let rows = 0
  function add(n, label, targets, path) {
    if (label !== null) {
      if (++rows > 6000) throw new RangeError('Too many route rows (limit 6000)')
      n.rows.push({ label, to: targets.slice() })
    }
    const row = label === null ? -1 : n.rows.length - 1
    const seen = new Set()
    for (const id of targets) {
      const to = find(id, path)
      if (seen.has(id)) throw new Error('Duplicate target "' + id + '" at ' + path)
      seen.add(id)
      if (edges.length >= 12000) throw new RangeError('Too many edges (limit 12000)')
      const edge = { from: n, to, row }
      n.outgoing.push(edge)
      to.incoming.push(edge)
      edges.push(edge)
    }
  }
  input.forEach((spec, i) => {
    const node = nodes[i]
    const path = 'nodes[' + i + ']'
    add(node, null, list(spec.dependsOn, path + '.dependsOn'), path + '.dependsOn')
    list(spec.routes, path + '.routes').forEach((r, j) => {
      const key = path + '.routes[' + j + ']'
      object(r, key)
      add(node, string(r.label, key + '.label'), list(r.to, key + '.to'), key + '.to')
    })
  })
  list(graph.edges, 'edges').forEach((e, i) => {
    const key = 'edges[' + i + ']'
    object(e, key)
    add(
      find(e.from, key + '.from'),
      e.label === undefined ? null : string(e.label, key + '.label'),
      [e.to],
      key + '.to',
    )
  })
  return { title, nodes, edges }
}
