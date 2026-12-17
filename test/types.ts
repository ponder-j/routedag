import { layout, mount, renderHTML, renderSVG, type Graph } from 'routedag'
const graph: Graph = {
  nodes: [{ id: 'item', routes: [{ label: 'first', to: ['part'] }] }, { id: 'part' }],
}
const scene = layout(graph)
const html: string = renderHTML(graph, { lang: 'zh' })
const svg: string = renderSVG(graph, { rowGap: 18 })
const view = mount(document.body, graph, { onSelect: (s) => s?.targets.join(',') })
view.select(scene.nodes[0].id)
view.fit()
view.zoom(1.2)
view.destroy()
