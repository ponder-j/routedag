import { normalize } from './model.mjs'

// Width is deterministic even in Node without access to browser fonts.
export function units(ch) {
  if (/\p{Mark}/u.test(ch)) return 0
  return /[MW@%&]/.test(ch) ? 1.42 : ch.codePointAt(0) > 255 ? 1.9 : 1
}
function textWidth(text) {
  let sum = 0
  for (const ch of text) sum += units(ch)
  return Math.ceil(sum * 7.9)
}
function measure(n) {
  const count = n.rows.length
  n.shared = new Set(n.incoming.map((e) => e.from)).size > 1
  n.root = !n.incoming.length
  n.width = Math.min(
    348,
    Math.max(
      138,
      textWidth(n.label) + 42 + (n.shared ? 24 : 0),
      ...n.rows.map((r) => textWidth(r.label) + 38),
    ),
  )
  n.height = count ? 46 + count * 31 : 44
}

function rank(nodes) {
  const ready = []
  for (const n of nodes) {
    n.pending = n.incoming.length
    if (!n.pending) ready.push(n)
  }
  for (const n of ready) {
    for (const { to } of n.outgoing) {
      to.rank = Math.max(to.rank, n.rank + 1)
      if (!--to.pending) ready.push(to)
    }
  }
  if (ready.length !== nodes.length) {
    // Follow unresolved predecessors until one repeats. Report the cycle itself.
    const visited = new Map()
    let n = nodes.find((n) => n.pending)
    while (!visited.has(n)) {
      visited.set(n, visited.size)
      n = n.incoming.find((e) => e.from.pending).from
    }
    const chain = Array.from(visited.keys()).slice(visited.get(n)).reverse()
    throw new Error('Dependency cycle: ' + [n, ...chain].map((v) => v.id).join(' → '))
  }
}

function makeColumns(nodes, edges) {
  const columns = []
  function place(item, rank) {
    const col = (columns[rank] ??= [])
    item.left = []
    item.right = []
    item.order = item.seed = col.length
    col.push(item)
  }
  for (const n of nodes) place(n, n.rank)
  let slots = 0
  for (const edge of edges) {
    const { from, to, row } = edge
    edge.port = row < 0 ? (from.rows.length ? 20 : from.height / 2) : 54 + row * 31
    edge.lanes = []
    let prev = from
    // A long edge occupies real space in each intermediate column.
    for (let i = from.rank + 1; i <= to.rank; i++) {
      let next = to
      if (i < to.rank) {
        if (++slots > 24000) throw new RangeError('Too many cross-layer segments (limit 24000)')
        next = { width: 0, height: 2 }
        place(next, i)
        edge.lanes.push(next)
      }
      const offset = prev === from ? edge.port - from.height / 2 : 0
      prev.right.push({ peer: next, offset: -offset })
      next.left.push({ peer: prev, offset })
      prev = next
    }
  }
  return columns
}
const average = (links, fn) => links.reduce((sum, l) => sum + fn(l), 0) / links.length

// Check adjacent swaps against both neighboring columns. Bound the extra
// work on dense graphs where all pairs of incident edges are expensive.
function refine(columns) {
  let budget = 500000
  function gain(a, b) {
    let saved = 0
    for (const side of ['left', 'right']) {
      const pos = (link) => link.peer.order + (side === 'left' ? link.offset / link.peer.height : 0)
      for (const u of a[side])
        for (const v of b[side]) {
          if (--budget < 0) return 0
          saved += Math.sign(pos(u) - pos(v))
        }
    }
    return saved
  }
  for (let pass = 0; pass < 5; pass++) {
    let changed = false
    for (const col of columns) {
      for (let i = 1; i < col.length; i++) {
        if (budget <= 0) return
        const a = col[i - 1],
          b = col[i]
        if (gain(a, b) > 0) {
          col[i - 1] = b
          b.order = i - 1
          col[i] = a
          a.order = i
          changed = true
        }
      }
    }
    if (!changed) break
  }
}

function reorder(columns, reverse) {
  // Sweep barycenters in both directions. Break ties by original input order.
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 'left' : 'right'
    for (const col of i % 2 ? columns : reverse) {
      for (const n of col)
        n.score = n[side].length
          ? average(n[side], (l) => l.peer.order + l.offset / l.peer.height)
          : n.order
      col.sort((a, b) => a.score - b.score || a.seed - b.seed)
      col.forEach((n, k) => (n.order = k))
    }
  }
}

// Weighted blocks give the closest non-overlapping placement to the neighbors'
// port centers. Coordinates below the mandatory heights and gaps are monotone.
function align(col, free, gap) {
  if (!free) return
  const blocks = []
  let top = 0
  col.forEach((n, i) => {
    const ends = n.left.concat(n.right)
    const center = ends.length
      ? average(ends, (l) => l.peer.y + l.peer.height / 2 + l.offset)
      : n.y + n.height / 2
    const block = { start: i, end: i, shift: center - n.height / 2 - top }
    while (blocks.length && blocks.at(-1).shift > block.shift) {
      const prev = blocks.pop()
      block.shift +=
        ((prev.shift - block.shift) * (prev.end - prev.start + 1)) / (i - prev.start + 1)
      block.start = prev.start
    }
    blocks.push(block)
    top += n.height + gap
  })
  top = 0
  for (const { start, end, shift } of blocks) {
    for (let i = start; i <= end; i++) {
      const n = col[i]
      n.y = top + Math.max(0, Math.min(free, shift))
      top += n.height + gap
    }
  }
}
function dimension(n, name, low) {
  if (!Number.isFinite(n) || n < low || n > 1000)
    throw new RangeError(name + ' must be between ' + low + ' and 1000')
  return n
}
export function layout(graph, { columnGap = 80, rowGap = 20, padding = 20 } = {}) {
  dimension(columnGap, 'columnGap', 24)
  dimension(rowGap, 'rowGap', 4)
  dimension(padding, 'padding', 0)
  const { title, nodes, edges } = normalize(graph)
  for (const n of nodes) measure(n)
  rank(nodes)
  const columns = makeColumns(nodes, edges)
  const reverse = columns.slice().reverse()
  reorder(columns, reverse)
  refine(columns)
  const heights = columns.map((c) => c.reduce((sum, n) => sum + n.height + rowGap, -rowGap))
  const height = Math.max(...heights)
  let x = padding
  columns.forEach((col, i) => {
    const size = Math.max(...col.map((n) => n.width))
    col.space = height - heights[i]
    let y = col.space / 2
    for (const n of col) {
      n.x = x + (size - n.width) / 2
      n.y = y
      n.start = x
      n.end = x + size
      y += n.height + rowGap
    }
    x += size + columnGap
  })
  for (let i = 0; i < 8; i++)
    for (const col of i % 2 ? reverse : columns) align(col, col.space, rowGap)
  return {
    title,
    width: x - columnGap + padding,
    height: height + 2 * padding,
    nodes: nodes.map(({ id, label, rows, rank, x, y, width, height, root, shared, status }) => ({
      id,
      label,
      rows,
      rank,
      x,
      y: y + padding,
      width,
      height,
      root,
      shared,
      status,
    })),
    edges: edges.map(({ from, to, port, lanes, row }) => {
      const a = from.y + port + padding,
        b = to.y + to.height / 2 + padding
      // Each pair of points spans one column. Curves occupy only the gaps.
      const points = [
        [from.x + from.width, a],
        [from.end, a],
      ]
      for (const lane of lanes) {
        const y = lane.y + lane.height / 2 + padding
        points.push([lane.start, y], [lane.end, y])
      }
      points.push([to.start, b], [to.x, b])
      return { from: from.id, to: to.id, row, points }
    }),
  }
}
