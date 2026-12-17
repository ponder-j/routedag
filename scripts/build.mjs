import { build } from 'esbuild'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { renderSVG, renderHTML } from '../src/index.js'
await mkdir('dist', { recursive: true })
const { outputFiles } = await build({
  entryPoints: ['demo/main.js'],
  bundle: true,
  write: false,
  target: 'es2022',
  charset: 'utf8',
  format: 'iife',
})
const shell = await readFile('demo/index.html', 'utf8')
await writeFile(
  'dist/routedag.html',
  shell.replace(
    '<script type="module" src="main.js"></script>',
    () => '<script>' + outputFiles[0].text + '</script>',
  ),
)
await build({
  entryPoints: ['src/index.js'],
  bundle: true,
  outfile: 'dist/routedag.js',
  format: 'iife',
  globalName: 'RouteDAG',
  target: 'es2022',
  charset: 'utf8',
})
const graph = JSON.parse(await readFile('examples/routes.json', 'utf8'))
await writeFile('dist/example.svg', renderSVG(graph))
await writeFile('dist/example.html', renderHTML(graph, { lang: 'zh' }))
