#!/usr/bin/env node
import { readFile, writeFile } from 'node:fs/promises'
import { parseArgs } from 'node:util'
import { renderSVG } from './lib/svg.mjs'
import { renderHTML } from './lib/html.mjs'
import { layout } from './lib/layout.mjs'

const help =
  'Usage: routedag graph.json [--svg out.svg] [--html out.html] [--lang zh|en] [--check] [--force]'
async function run() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      svg: { type: 'string' },
      html: { type: 'string' },
      lang: { type: 'string', default: 'en' },
      help: { type: 'boolean', short: 'h' },
      check: { type: 'boolean' },
      force: { type: 'boolean' },
    },
  })
  if (values.help) {
    console.log(help)
    return
  }
  if (positionals.length !== 1 || !['zh', 'en'].includes(values.lang)) throw new Error(help)
  for (const format of ['svg', 'html']) {
    if (values[format] !== undefined && !values[format].toLowerCase().endsWith('.' + format))
      throw new Error('Expected a .' + format + ' output path')
  }
  const raw = await readFile(positionals[0], 'utf8')
  const graph = JSON.parse(raw.replace(/^\uFEFF/, ''))
  const options = { lang: values.lang }
  if (values.check) {
    const scene = layout(graph)
    console.error(scene.nodes.length + ' nodes, ' + scene.edges.length + ' edges')
  }
  const flag = values.force ? 'w' : 'wx'
  if (!values.svg && !values.html && !values.check) process.stdout.write(renderSVG(graph))
  if (values.svg) await writeFile(values.svg, renderSVG(graph), { flag })
  if (values.html) await writeFile(values.html, renderHTML(graph, options), { flag })
}
run().catch((error) => {
  console.error('RouteDAG: ' + error.message)
  process.exitCode = 1
})
