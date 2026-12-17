import { layout } from './layout.mjs'
import { draw } from './svg.mjs'

// Keep all browser behavior in this closure. It is also embedded in a standalone
// document by renderHTML, without a CDN, fetch request or inline JSON payload.
export function attach(svg, onSelect) {
  const [, , width, height] = svg.getAttribute('viewBox').split(' ').map(Number)
  const nodes = [...svg.querySelectorAll('[data-node]')]
  const edges = [...svg.querySelectorAll('[data-from]')]
  const index = new Map(nodes.map((n) => [n.dataset.node, n]))
  const controller = new AbortController()
  const listen = (target, event, fn, opts = {}) =>
    target.addEventListener(event, fn, { ...opts, signal: controller.signal })
  let x = 0,
    y = 0,
    z = 1,
    drag = null,
    moved = false
  svg.style.cssText =
    'display:block;width:100%;height:100%;cursor:grab;touch-action:none;user-select:none'
  svg.setAttribute('role', 'group')
  function paint() {
    svg.setAttribute('viewBox', [x, y, width / z, height / z].join(' '))
  }
  function fit() {
    z = 1
    x = y = 0
    paint()
  }
  function zoom(factor, cx = x + width / z / 2, cy = y + height / z / 2) {
    if (!Number.isFinite(factor) || factor <= 0) return
    const next = Math.min(128, Math.max(0.2, z * factor))
    x = cx - ((cx - x) * z) / next
    y = cy - ((cy - y) * z) / next
    z = next
    paint()
  }
  function point(e) {
    const p = svg.createSVGPoint()
    p.x = e.clientX
    p.y = e.clientY
    return p.matrixTransform(svg.getScreenCTM().inverse())
  }
  function select(id, row = -1) {
    if (id !== null && !index.has(id)) throw new Error('Unknown node: ' + id)
    if (
      row !== -1 &&
      (!Number.isInteger(row) ||
        row < 0 ||
        row >= (index.get(id)?.querySelectorAll('[data-route]').length ?? 0))
    )
      throw new Error('Invalid route index')
    const linked = new Set([id])
    const targets = new Set(),
      sources = new Set()
    for (const line of edges) {
      const { from, to } = line.dataset
      const out = from === id && (row === -1 || Number(line.dataset.row) === row)
      const incoming = to === id && row === -1
      if (out) {
        linked.add(to)
        targets.add(to)
      }
      if (incoming) {
        linked.add(from)
        sources.add(from)
      }
      line.style.stroke = out ? '#087769' : incoming ? '#5272bb' : ''
      line.style.strokeWidth = out || incoming ? '2.6' : ''
      line.style.opacity = id === null || out || incoming ? '1' : '.22'
    }
    for (const node of nodes) {
      const active = node.dataset.node === id
      node.style.opacity = id === null || linked.has(node.dataset.node) ? '1' : '.41'
      node.querySelector('rect').style.strokeWidth = active ? '2.6' : ''
      for (const r of node.querySelectorAll('[data-route]')) {
        r.style.opacity = active && row !== -1 && Number(r.dataset.route) !== row ? '.42' : '1'
      }
    }
    const n = index.get(id)
    const labelOf = (n) => n.querySelector('title').textContent
    if (onSelect)
      onSelect(
        n
          ? {
              id,
              label: labelOf(n),
              row,
              route: row === -1 ? null : labelOf(n.querySelector('[data-route="' + row + '"]')),
              targets: [...targets],
              sources: [...sources],
            }
          : null,
      )
  }
  for (const node of nodes) {
    node.style.cursor = 'pointer'
    node.setAttribute('tabindex', '0')
    node.setAttribute('role', 'button')
    for (const r of node.querySelectorAll('[data-route]')) {
      r.setAttribute('tabindex', '0')
      r.setAttribute('role', 'button')
    }
  }
  function activate(target) {
    const n = target.closest('[data-node]')
    const route = target.closest('[data-route]')
    select(n ? n.dataset.node : null, route ? Number(route.dataset.route) : -1)
  }
  listen(svg, 'keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      activate(e.target)
    }
    if (e.key === 'Escape') select(null)
  })
  listen(
    svg,
    'wheel',
    (e) => {
      e.preventDefault()
      const p = point(e)
      zoom(Math.exp(-Math.sign(e.deltaY) * 0.16), p.x, p.y)
    },
    { passive: false },
  )
  listen(svg, 'pointerdown', (e) => {
    if (e.button !== 0 || !e.isPrimary) return
    moved = false
    drag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x,
      y,
      scale: svg.getScreenCTM().a,
    }
  })
  listen(svg, 'pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX - drag.startX,
      dy = e.clientY - drag.startY
    if (!moved && Math.hypot(dx, dy) < 4) return
    moved = true
    svg.setPointerCapture(e.pointerId)
    svg.style.cursor = 'grabbing'
    x = drag.x - dx / drag.scale
    y = drag.y - dy / drag.scale
    paint()
  })
  function release() {
    drag = null
    svg.style.cursor = 'grab'
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(svg, type, release)
  listen(svg, 'pointerleave', () => {
    if (!moved) release()
  })
  listen(svg, 'click', (e) => {
    if (!moved) activate(e.target)
  })
  return {
    svg,
    fit,
    zoom,
    select,
    destroy() {
      controller.abort()
      svg.remove()
    },
  }
}

export function mount(container, graph, { onSelect, ...options } = {}) {
  const scene = layout(graph, options)
  container.innerHTML = draw(scene)
  return attach(container.firstElementChild, onSelect)
}
