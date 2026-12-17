import { layout, units } from './layout.mjs'
const xml = (s) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
const round = (x) => Math.round(x * 100) / 100
const colors = {
  root: ['#e0f5ed', '#35947e', '#096653'],
  branch: ['#edf4ff', '#96b5da', '#234c83'],
  leaf: ['#ffffff', '#b8ccd9', '#233d53'],
  route: ['#f5f1fe', '#beabe3', '#5d3d98'],
  terminal: ['#f6f9fc', '#cbd9e3', '#344f65'],
  success: ['#e0f5eb', '#61ac91', '#076749'],
  running: ['#e3f0ff', '#669bde', '#164e98'],
  failed: ['#ffedec', '#df8c83', '#a4322a'],
  muted: ['#f1f4f6', '#c4cdd5', '#536975'],
}
function clip(s, w) {
  let sum = 0,
    out = ''
  for (const c of s) {
    sum += units(c) * 7.9
    if (sum > w - 10) return out + '…'
    out += c
  }
  return out
}
function connector({ from, to, row, points }) {
  let [x, y] = points[1]
  let path = 'M' + points[0][0] + ' ' + round(y) + 'H' + x
  for (let i = 2; i < points.length; i += 2) {
    const [u, v] = points[i]
    const mid = round((x + u) / 2)
    x = points[i + 1][0]
    path +=
      'C' + mid + ' ' + round(y) + ' ' + mid + ' ' + round(v) + ' ' + u + ' ' + round(v) + 'H' + x
    y = v
  }
  return (
    '<path data-from="' +
    xml(from) +
    '" data-to="' +
    xml(to) +
    '" data-row="' +
    row +
    '" d="' +
    path +
    '" />'
  )
}
function rect(x, y, w, h, r, palette) {
  return (
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    r +
    '" fill="' +
    palette[0] +
    '" stroke="' +
    palette[1] +
    '" stroke-width="1.2"/>'
  )
}
function text(x, y, s, ink, size = 14, weight = 600) {
  return (
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="' +
    ink +
    '" font-size="' +
    size +
    '" font-weight="' +
    weight +
    '">' +
    xml(s) +
    '</text>'
  )
}
function dot(x, y, fill, r = 3.3) {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>'
}
function box(n) {
  const w = n.width
  const pal =
    n.status !== 'default'
      ? colors[n.status]
      : n.root
        ? colors.root
        : n.rows.length
          ? colors.branch
          : colors.leaf
  const name = xml(n.label)
  const tip = name + (n.status === 'default' ? '' : ' · ' + n.status)
  let out =
    '<g transform="translate(' +
    n.x +
    ' ' +
    round(n.y) +
    ')" data-node="' +
    xml(n.id) +
    '" role="group" aria-label="' +
    tip +
    '"><title>' +
    tip +
    '</title>'
  out += rect(0, 0, w, n.height, 9, pal)
  out += dot(15, 22, pal[1], 4) + text(27, 27, clip(n.label, w - (n.shared ? 56 : 34)), pal[2])
  if (n.shared) {
    out +=
      '<path d="M' +
      (w - 25) +
      ' 16 l7 6 6 0 m-13 6 7-6" fill="none" stroke="' +
      pal[2] +
      '" stroke-width="1.6" stroke-linecap="round"/>'
  }
  n.rows.forEach((r, i) => {
    const ink = r.to.length ? colors.route : colors.terminal
    const y = 41 + i * 31
    out += '<g data-route="' + i + '"><title>' + xml(r.label) + '</title>'
    out += rect(7, y, w - 14, 26, 5, ink)
    out += text(16, y + 18, clip(r.label, w - 28), ink[2], 13, 500)
    if (r.to.length) out += dot(w, y + 13, ink[2])
    out += '</g>'
  })
  return out + '</g>'
}
export function draw(scene) {
  const { title, width, height, nodes, edges } = scene
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    width +
    '" height="' +
    height +
    '" viewBox="0 0 ' +
    width +
    ' ' +
    height +
    '" font-family="Segoe UI, PingFang SC, Microsoft YaHei, system-ui, sans-serif" role="img" aria-label="' +
    xml(title) +
    '"><title>' +
    xml(title) +
    '</title><g fill="none" stroke="#92abbe" stroke-width="1.65" stroke-linejoin="round">' +
    edges.map(connector).join('') +
    '</g>' +
    nodes.map(box).join('') +
    '</svg>'
  )
}
export function renderSVG(graph, options) {
  return draw(layout(graph, options))
}
