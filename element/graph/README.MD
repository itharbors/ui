# `@itharbors/ui-graph`

基于 `@itharbors/ui-core` 构建的可扩展节点图与框图画布组件（`<v-graph>` / `<v-graph-node>` / `<v-graph-node-param>`），采用 Canvas 网格 + SVG 连线 + Shadow DOM 节点三层混合渲染架构，内置流程图（`flow-chart`）与类图（`class-diagram`）主题。

## 快速示例

以下路径适用于仓库[本地预览服务](../../docs/tooling/preview.md)。

```html
<v-graph type="flow-chart" style="width: 100%; height: 480px;"></v-graph>

<script type="module">
    import '/graph/flow-chart.esm.js';

    const $graph = document.querySelector('v-graph');
    const a = $graph.addNode({ type: 'node', position: { x: -120, y: 0 }, details: { label: 'Input' } });
    const b = $graph.addNode({ type: 'node', position: { x: 120, y: 0 }, details: { label: 'Output' } });
    $graph.addLine({ type: 'curve', details: {}, input: { node: a }, output: { node: b } });
</script>
```

完整交互示例请参见 [`./example/`](./example)（`flow.html`、`class.html`、`custom.html`）。

## 设计与规范文档（唯一设计源）

[文档总索引](../../docs/README.md)

本模块的渲染管线、类型注册表、连接点几何算法及完整事件协议已统一迁移并维护在仓库根 `docs/` 目录中：

- [`@itharbors/ui-graph` 节点图核心架构设计](../../docs/components/graph.md)
- [`@itharbors/ui-graph` 数据模型与事件协议](../../docs/components/graph-events.md)
