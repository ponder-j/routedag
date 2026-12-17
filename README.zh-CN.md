# RouteDAG 自动全图

[English](README.md) · [下载 Codex Skill](https://github.com/ponder-j/routedag/releases/latest/download/routedag-skill.zip) · [下载离线编辑器](https://github.com/ponder-j/routedag/releases/latest/download/routedag.html)

用一句话或一份 JSON 描述依赖，自动生成可交互的分层图。适合展示证明分解、实验流程、项目构建和共享依赖。

![复现实验的两条候选路线](docs/example.svg)

图中的紫色行表示不同方案。同一行连出的条件需要同时满足。例如从源码运行需要构建程序和数据集，使用容器则需要镜像和同一份数据集。两个方案共享的数据集只画一次。[查看这张图的原始 JSON](examples/routes.json)。

## 不写代码也能用

下载 [routedag.html](https://github.com/ponder-j/routedag/releases/latest/download/routedag.html)，双击打开。修改左侧 JSON 或导入文件，右侧会重新排版。点击节点或候选路线查看依赖，滚轮缩放，拖动平移。可保存 JSON、导出 SVG，或把独立 HTML 发给别人离线查看。

## 安装 Codex Skill

在 Codex 里输入

```text
$skill-installer 请安装 https://github.com/ponder-j/routedag/tree/main/skills/routedag
```

也可以将 [Skill 压缩包](https://github.com/ponder-j/routedag/releases/latest/download/routedag-skill.zip) 解压到 `~/.codex/skills/`，确保能找到 `~/.codex/skills/routedag/SKILL.md`。需要 Node.js 22 或更高版本。开启新会话后可以直接说

```text
$routedag 请画一张论文评审的依赖图。常规评审需要评审意见和合规检查，
复审需要作者回复和同一个合规检查。请给我 JSON、SVG 和交互式 HTML。
```

Codex 负责把描述整理成 JSON，绘图脚本只在本机运行。Skill 自带渲染器，无需安装 npm 依赖。

## JSON 怎么写

最简单的图只需要给出节点 ID 和它依赖的节点。图从左到右读，左侧的报告需要右侧的统计结果和插图。

```json
{
  "nodes": [
    { "id": "报告", "dependsOn": ["统计结果", "插图"] },
    { "id": "统计结果", "dependsOn": ["数据"] },
    { "id": "插图", "dependsOn": ["数据"] },
    { "id": "数据" }
  ]
}
```

如果有多个候选方案，在同一个节点下添加多行 `routes`。例如把下面这个对象放进 `nodes`，并加上对应的三个前提节点。

```json
{
  "id": "录用决定",
  "routes": [
    { "label": "常规评审", "to": ["评审意见", "合规检查"] },
    { "label": "复审", "to": ["作者回复", "合规检查"] }
  ]
}
```

- 每个节点的 `id` 是唯一字符串。可用 `label` 指定显示名称。
- `dependsOn` 指所有方案都需要的依赖。`routes` 内每行是一种方案，行内的 `to` 指该方案需要的所有依赖。空数组表示终止选项。
- 也支持单独的 `edges` 数组。`{"from":"A","to":"B"}` 表示 A 依赖 B。不要重复声明同一条连接。
- 节点状态 `status` 可取 `default`、`success`、`running`、`failed`、`muted`。颜色反映输入提供的状态。
- 只支持有向无环图。引用不存在的节点、重复 ID 或形成环路时会报错。图形本身不判断证明是否成立。

可参考 [JSON Schema](schema.json)、[多路线示例](examples/routes.json) 和 [独立边表示例](examples/edges.json)。

## 命令行与网页集成

克隆仓库后，在根目录运行

```sh
node skills/routedag/scripts/render.mjs examples/routes.json --check --svg graph.svg --html graph.html --lang zh
```

单独使用 `--check` 可以校验输入。已有文件默认不会覆盖，需要替换时加 `--force`。

网页里可以直接下载 [routedag.js](https://github.com/ponder-j/routedag/releases/latest/download/routedag.js)，把它放在 HTML 旁边。

```html
<div id="diagram" style="height: 480px"></div>
<script src="./routedag.js"></script>
<script>
  const graph = { nodes: [{ id: '报告', dependsOn: ['数据'] }, { id: '数据' }] }
  const view = RouteDAG.mount(document.getElementById('diagram'), graph)
</script>
```

也可运行 `npm install github:ponder-j/routedag#v0.1.0` 作为 ES 模块使用。[完整接口和开发说明](README.md#use-the-javascript-library)。

布局按依赖关系分层，为跨层边预留通道，通过重心排序和相邻交换减少交叉。较长的标签会截断，可悬停查看全文。单图最多支持 3,000 个节点、6,000 个路线行、12,000 条边和 24,000 个中间占位点。

[MIT 许可证](LICENSE)
