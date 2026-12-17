import { mount, renderSVG, renderHTML } from '../src/index.js'
import routes from '../examples/routes.json' with { type: 'json' }
import shared from '../examples/shared.json' with { type: 'json' }
import edges from '../examples/edges.json' with { type: 'json' }
const $ = (id) => document.getElementById(id)
const examples = [routes, shared, edges]
for (const ex of examples) $('example').add(new Option(ex.title))
const input = $('source')
const hint = '点击节点或路线查看依赖关系，滚轮缩放，拖动画布平移。'
let view, graph
function showStatus(msg, error = false) {
  $('status').textContent = msg
  $('status').classList.toggle('error', error)
  for (const key of ['html', 'svg', 'save']) $(key).disabled = error
}
function update() {
  try {
    const next = JSON.parse(input.value)
    const names = new Map(
      (Array.isArray(next?.nodes) ? next.nodes : []).map((n) => [n?.id, n?.label || n?.id]),
    )
    const labels = (ids) => ids.map((id) => names.get(id)).join('、')
    const onSelect = (s) => {
      const details = []
      if (s) {
        details.push(s.label)
        if (s.route) details.push(s.route)
        if (s.targets.length) details.push('依赖 ' + labels(s.targets))
        if (s.sources.length) details.push('上游 ' + labels(s.sources))
      }
      $('info').textContent = details.join('　·　') || hint
    }
    const nextView = mount($('graph'), next, { onSelect })
    if (view) view.destroy()
    view = nextView
    graph = next
    $('stats').textContent =
      names.size + ' 个节点　' + view.svg.querySelectorAll('[data-from]').length + ' 条连线'
    onSelect(null)
    showStatus('已根据 JSON 自动布局')
  } catch (err) {
    showStatus(err.message + ' · 保留上一次有效图形', true)
  }
}
function load(spec) {
  input.value = JSON.stringify(spec, null, 2)
  input.scrollTop = 0
  update()
}
$('format').onclick = () => {
  try {
    load(JSON.parse(input.value))
  } catch {
    update()
  }
}
input.oninput = () => {
  $('example').selectedIndex = -1
  update()
}
$('example').onchange = () => load(examples[$('example').selectedIndex])
$('fit').onclick = () => {
  view.fit()
  view.select(null)
}
$('less').onclick = () => view.zoom(0.8)
$('more').onclick = () => view.zoom(1.25)
$('import').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  e.target.value = ''
  try {
    if (file.size > 4 * 1024 * 1024) throw Error('文件大于 4 MiB，可用命令行绘图。')
    input.value = await file.text()
    input.oninput()
  } catch (err) {
    showStatus(err.message, true)
  }
}
function save(name, mime, data) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([data], { type: mime + ';charset=utf-8' }))
  a.download = 'routedag.' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
$('svg').onclick = () => save('svg', 'image/svg+xml', renderSVG(graph))
$('html').onclick = () => save('html', 'text/html', renderHTML(graph, { lang: 'zh' }))
$('save').onclick = () => save('json', 'application/json', JSON.stringify(graph, null, 2))
load(routes)
