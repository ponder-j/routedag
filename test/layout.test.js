import test from 'node:test'
import assert from 'node:assert/strict'
import { layout, renderHTML, renderSVG } from '../src/index.js'
import routes from '../examples/routes.json' with { type: 'json' }
import shared from '../examples/shared.json' with { type: 'json' }
import edges from '../examples/edges.json' with { type: 'json' }

function check(input) {
  const before = structuredClone(input)
  const scene = layout(input)
  assert.deepEqual(input, before)
  assert.deepEqual(scene, layout(input))
  assert.doesNotThrow(() => JSON.stringify(scene))
  const { nodes, edges, width, height } = scene
  assert.equal(nodes.length, input.nodes.length)
  for (const n of nodes) {
    assert(n.x >= 0 && n.y >= 0 && n.x + n.width <= width + 1e-6 && n.y + n.height <= height + 1e-6)
    for (const other of nodes)
      if (n !== other) {
        assert(
          n.x + n.width <= other.x ||
            other.x + other.width <= n.x ||
            n.y + n.height <= other.y ||
            other.y + other.height <= n.y,
        )
      }
  }
  for (const edge of edges) {
    const from = nodes.find((n) => n.id === edge.from)
    const to = nodes.find((n) => n.id === edge.to)
    assert(from.rank < to.rank)
    assert.equal(edge.points.length, 2 * (to.rank - from.rank + 1))
    assert.equal(edge.points[0][0], from.x + from.width)
    assert.equal(edge.points.at(-1)[0], to.x)
    for (let i = 2; i < edge.points.length - 2; i += 2) {
      const [start, y] = edge.points[i],
        [end] = edge.points[i + 1]
      for (const n of nodes)
        if (n.x < end && n.x + n.width > start) assert(n.y + n.height < y || n.y > y)
    }
  }
  return scene
}
test('one exit per alternative, all members share its port', () => {
  const scene = check(routes)
  assert.equal(scene.edges.length, 11)
  const root = scene.edges.filter((e) => e.from === 'result')
  assert.deepEqual(root[0].points[0], root[1].points[0])
  assert.notEqual(root[1].points[0][1], root[2].points[0][1])
  assert.equal(scene.nodes.filter((n) => n.id === 'source' && n.shared).length, 1)
  assert.equal(scene.nodes.find((n) => n.id === 'image').rows.at(-1).to.length, 0)
})
test('shared nodes and long edges reserve enough space', () => {
  const a = check(shared),
    b = check(edges)
  assert.equal(a.nodes.filter((n) => n.shared).length, 1)
  assert(b.edges.some((e) => e.points.length >= 8))
})
test('both dependency formats agree for unlabeled edges', () => {
  const nodes = [{ id: 'x' }, { id: 'y' }]
  assert.deepEqual(
    layout({ nodes, edges: [{ from: 'x', to: 'y' }] }),
    layout({ nodes: [{ id: 'x', dependsOn: ['y'] }, nodes[1]] }),
  )
})
test('multiple roots, singletons, non-ASCII and special object keys', () => {
  const data = {
    nodes: [{ id: '__proto__', dependsOn: ['😀'] }, { id: 'constructor' }, { id: '😀' }],
  }
  assert.equal(check(data).nodes.filter((n) => n.root).length, 2)
  assert.equal(check({ nodes: [{ id: 'x' }] }).edges.length, 0)
})
test('deterministic generated DAGs and skipped ranks', () => {
  let seed = 81
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let n = 3; n <= 42; n += 3) {
    const nodes = Array.from({ length: n }, (_, i) => ({
      id: String(i),
      label: '测试-' + i + 'ww'.repeat(i % 10),
    }))
    for (const [i, node] of nodes.entries()) {
      node.routes = Array.from({ length: i % 4 }, (_, j) => ({
        label: 'Group ' + j,
        to: nodes
          .slice(i + 1)
          .filter(() => random() < 0.16)
          .map((n) => n.id),
      }))
    }
    check({ nodes })
  }
})
test('returns an actual cycle, not a downstream blocked goal', () => {
  const nodes = [
    { id: 'leaf' },
    { id: 'a', dependsOn: ['b', 'leaf'] },
    { id: 'b', dependsOn: ['c'] },
    { id: 'c', dependsOn: ['a'] },
  ]
  assert.throws(() => layout({ nodes }), /cycle: (a → b → c → a|b → c → a → b|c → a → b → c)/)
  assert.throws(() => layout({ nodes: [{ id: 'a', dependsOn: ['a'] }] }), /a → a/)
})
test('descriptive validation errors', () => {
  for (const [nodes, reason] of [
    [[], /nodes/],
    [[{ id: 'a' }, { id: 'a' }], /Duplicate node/],
    [[{ id: 'a', dependsOn: ['x'] }], /Unknown node/],
    [[{ id: 'a', routes: [{ label: 'x', to: ['b', 'b'] }] }, { id: 'b' }], /Duplicate target/],
    [[{ id: 'a', routes: 'wrong' }], /routes/],
    [[{ id: 'a', status: 'bad' }], /status/],
    [[{ id: 'a', label: '\ud800' }], /text/],
  ])
    assert.throws(() => layout({ nodes }), reason)
  assert.throws(() => layout(routes, { rowGap: -1 }), /rowGap/)
})
test('text and attribute escaping in SVG and standalone HTML', () => {
  const text = '"><script>alert(1)</script> & x\'s'
  const data = { title: text, nodes: [{ id: text, routes: [{ label: text }] }] }
  const svg = renderSVG(data),
    html = renderHTML(data)
  assert(!svg.includes('<script>'))
  assert(svg.includes('&lt;script&gt;') && svg.includes('&amp;') && svg.includes('&quot;'))
  assert.equal(html.match(/<script>/g).length, 1)
  assert(!html.includes('alert(1)</script>'))
  assert(!html.includes('script src='))
})
test('resource limits stop excessive expansion', () => {
  assert.throws(
    () => layout({ nodes: Array.from({ length: 3001 }, (_, i) => ({ id: String(i) })) }),
    /3000/,
  )
  const nodes = Array.from({ length: 320 }, (_, i) => ({
    id: String(i),
    dependsOn: i ? [String(i - 1)] : [],
  }))
  nodes[319].dependsOn.push(...nodes.slice(0, 105).map((n) => n.id))
  assert.throws(() => layout({ nodes }), /cross-layer/)
})
