import { renderSVG } from './svg.mjs'
import { attach } from './view.mjs'

function start(attachView, zh) {
  const get = (id) => document.getElementById(id)
  const note = get('note')
  const prompt = note.textContent
  const view = attachView(document.querySelector('svg'), (s) => {
    if (!s) {
      note.textContent = prompt
      return
    }
    const pieces = [s.label]
    if (s.route) pieces.push(s.route)
    if (s.targets.length) pieces.push((zh ? '依赖 ' : 'Needs ') + s.targets.join(', '))
    if (s.sources.length) pieces.push((zh ? '上游 ' : 'Used by ') + s.sources.join(', '))
    note.textContent = pieces.join('   ·   ')
  })
  get('fit').onclick = () => {
    view.fit()
    view.select(null)
  }
  get('plus').onclick = () => view.zoom(1.25)
  get('minus').onclick = () => view.zoom(0.8)
  document.querySelector('h1').textContent = document.querySelector('svg title').textContent
  document.title = document.querySelector('h1').textContent
}
export function renderHTML(graph, { lang = 'en', ...options } = {}) {
  const zh = lang === 'zh'
  const svg = renderSVG(graph, options)
  const guide = zh
    ? '点击节点或路线查看依赖，滚轮缩放，拖动画布平移。'
    : 'Select a node or route to see its dependencies. Scroll to zoom and drag to pan.'
  return `<!doctype html>
<html lang="${zh ? 'zh-CN' : 'en'}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>RouteDAG</title>
<style>
body{margin:0;height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto;color:#183a51;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif}
header,footer{padding:14px 3vw;display:flex;align-items:center;gap:8px}h1{font-size:18px;margin:0 auto 0 0;overflow-wrap:anywhere}
button{background:white;color:inherit;border:1px solid #cbdbe3;padding:6px 11px;white-space:nowrap;border-radius:6px;cursor:pointer}button:hover{background:#edf8f5}
main{background:radial-gradient(#d3e1e8 .85px,transparent 1px) 0 0/16px 16px #f7fbfc;border-block:1px solid #d7e5ea}
footer{overflow:auto;max-height:18vh;display:block;overflow-wrap:anywhere}g:focus-visible{outline:2px solid #107b64}
</style>
<header><h1>RouteDAG</h1><button id="minus" aria-label="${zh ? '缩小' : 'Zoom out'}">−</button><button id="fit">${zh ? '还原' : 'Reset'}</button><button id="plus" aria-label="${zh ? '放大' : 'Zoom in'}">+</button></header>
<main>${svg}</main>
<footer id="note" aria-live="polite">${guide}</footer>
<script>(${start.toString()})(${attach.toString()},${zh})</script></html>`
}
