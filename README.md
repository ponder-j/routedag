# RouteDAG

[中文说明](README.zh-CN.md) · [Download the Codex skill](https://github.com/ponder-j/routedag/releases/latest/download/routedag-skill.zip) · [Download the offline editor](https://github.com/ponder-j/routedag/releases/latest/download/routedag.html)

Turn a description or JSON into a left-to-right dependency diagram. One node can have **alternative routes**. Each route can require **several inputs together**. Shared prerequisites appear once, even when multiple routes reference them.

![Two ways to reproduce an experiment. Building from source and using a container both need the dataset.](docs/example.svg)

The diagram comes from [eight nodes and eleven links](examples/routes.json). Each purple row has its own exit port. Follow the connections from left to right. Select a row in the interactive viewer to isolate its inputs.

## Use it in Codex

Ask Codex to install the skill from this repository.

```text
$skill-installer install https://github.com/ponder-j/routedag/tree/main/skills/routedag
```

Or copy [skills/routedag](skills/routedag) into `~/.codex/skills/routedag`. Start a fresh Codex session with Node.js 22+ available. No npm install is required for the skill.

```text
$routedag Draw a release decision with two routes. A local build needs
source and tests. A container build needs an image and the same tests.
Give me the JSON, SVG and interactive HTML.
```

The agent translates prose into JSON. The bundled renderer performs the layout locally. It does not call a model or an external service.

## Start with JSON

Download [routedag.html](https://github.com/ponder-j/routedag/releases/latest/download/routedag.html), open it in a browser, edit the JSON and export SVG or interactive HTML. The editor has Chinese controls and works offline. The command line also supports English viewer controls.

```json
{
  "title": "Release decision",
  "nodes": [
    {
      "id": "release",
      "label": "Release",
      "routes": [
        { "label": "Local build", "to": ["source", "tests"] },
        { "label": "Container", "to": ["image", "tests"] }
      ]
    },
    { "id": "source", "label": "Source code" },
    { "id": "image", "label": "Image" },
    { "id": "tests", "label": "Tests" }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `nodes[].id` | Unique string. Refer to the same ID to share a node. |
| `nodes[].label` | Display text. Defaults to the ID. |
| `nodes[].dependsOn` | Array of IDs required regardless of route. A dependency appears to the right of its consumer. |
| `nodes[].routes` | Each row is an alternative. Its `to` array holds the prerequisites for that option. An empty array shows a terminal action. |
| `edges` | Alternative form. `{"from":"A","to":"B"}` means A depends on B. An optional label creates a route row. |
| `nodes[].status` | Optional color preset. Choose `default`, `success`, `running`, `failed` or `muted`. |

Examples cover [simple prerequisites](examples/shared.json), [alternative routes](examples/routes.json) and [explicit edges](examples/edges.json). Use the [JSON Schema](schema.json) for editing. The renderer checks IDs, targets and cycles at runtime. Use one representation per connection.

## Render from the command line

From a clone with Node.js 22+ you can run the skill's CLI directly.

```sh
node skills/routedag/scripts/render.mjs examples/routes.json --check --svg graph.svg --html graph.html --lang en
```

Use `--check` alone to validate and count nodes and links. With no output or check flags, SVG is written to stdout. Use `--force` to replace existing output files. A saved HTML viewer includes pan, zoom, reset, keyboard selection and highlighted dependencies. The SVG can be embedded directly in a paper, presentation or README.

## Use the JavaScript library

Install the tagged version from GitHub. The package provides ES modules, TypeScript declarations and a `routedag` command. It has no production dependencies.

```sh
npm install github:ponder-j/routedag#v0.1.0
```

```js
import { layout, renderSVG, renderHTML, mount } from 'routedag'

const graph = { nodes: [{ id: 'A', dependsOn: ['B'] }, { id: 'B' }] }
const svg = renderSVG(graph)
const html = renderHTML(graph, { lang: 'en' })
const { nodes, edges } = layout(graph, { columnGap: 96 })
```

For a browser app, give the container a height and pass the same object to `mount`. Alternatively, load [routedag.js](https://github.com/ponder-j/routedag/releases/latest/download/routedag.js) as a classic script and use `RouteDAG.mount`.

```js
const view = mount(document.querySelector('#diagram'), graph, {
  onSelect: selection => console.log(selection?.targets),
})
view.select('A')
view.zoom(1.2)
view.fit()
// Call view.destroy() when unmounting.
```

The [types](src/index.d.ts) document the output coordinates, port rows and selection callback. All functions take optional `columnGap` (80), `rowGap` (20) and `padding` (20) in SVG units.

## Scope and development

The layout ranks a DAG by longest paths, reserves lanes for long edges, reduces crossings with barycenter sweeps and adjacent swaps, and aligns boxes while respecting their sizes. Labels may be shortened visually. Hover to see the full text. Cycles are reported with a path. The renderer draws the given dependencies and makes no claims about their correctness.

For predictable resource use, graphs are limited to 3,000 nodes, 6,000 route rows, 12,000 edges and 24,000 intermediate lane slots. Large graphs are easier to read as smaller subgraphs.

```sh
npm ci
npm run check
```

The development build creates the editor, browser bundle and example outputs in `dist/`. The canonical renderer lives in [the self-contained skill](skills/routedag/scripts/lib). The package exports that same code.

[MIT license](LICENSE)
