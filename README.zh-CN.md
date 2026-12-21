# `@itharbors/ui`

[![CI Status](https://github.com/itharbors/ui/actions/workflows/ci.yaml/badge.svg)](https://github.com/itharbors/ui/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg)

[English](./README.md) · [简体中文](./README.zh-CN.md)

基于原生 Web Components 与 TypeScript 编写的框架无关轻量 UI 组件库，包含自定义元素底座、树形视图以及可扩展的节点图编辑器画布（`<v-graph>`）。

> **当前状态**：实验性源码仓库（暂未发布至 npm 官方源）。可通过克隆源码在本地一键编译并启动交互预览服务。

## 组件目录（`element/`）

| 子模块 | 组件 / 职责 | 核心能力 |
| :--- | :--- | :--- |
| [`element/core`](./element/core) | 基础自定义元素底座 | Shadow DOM 封装、主题样式注入与通用生命周期约定 |
| [`element/tree`](./element/tree) | `<v-tree>` / `<v-tree-item>` | 支持折叠层级树、平铺列表与自定义节点模板（[示例](./element/tree/example)） |
| [`element/graph`](./element/graph) | `<v-graph>` | 支持画布平移/缩放、自定义节点内容、多方向输入/输出端口与连线，内置流程图与类图主题（[示例](./element/graph/example)） |

## 快速体验与本地构建

```bash
# 1. 克隆仓库
git clone https://github.com/itharbors/ui.git
cd ui

# 2. 安装依赖并构建各组件的 ESM 产物
npm install
npm run build

# 3. 启动本地网页服务预览交互 Demo
npm run server
```

## 示例：使用 `<v-graph>` 渲染流程图画布

```html
<v-graph type="flow-chart" style="width: 100%; height: 480px;"></v-graph>

<script type="module">
  import './flow-chart.esm.js';

  const graph = document.querySelector('v-graph');
  graph.data.setProperty('nodes', [
    { id: 'start', x: 80, y: 120, title: '输入节点' },
    { id: 'end', x: 340, y: 120, title: '输出节点' },
  ]);
</script>
```

完整可运行示例请参考 [`element/graph/example/`](./element/graph/example)（`flow.html`、`class.html`、`custom.html`）与 [`element/tree/example/`](./element/tree/example)。

## 设计文档库（`docs/` 唯一设计源）

仓库根目录下的 [`docs/`](./docs/README.md) 是本项目的**唯一架构与组件设计事实源（Single Source of Truth）**：

- [设计文档库总索引与维护准则](./docs/README.md)
- [系统总体架构与工程规范](./docs/architecture/overview.md)
- 组件详细设计：[`ui-core` 底座](./docs/components/core.md) · [`ui-tree` 树形视图](./docs/components/tree.md) · [`ui-graph` 核心架构](./docs/components/graph.md) · [`ui-graph` 数据与事件协议](./docs/components/graph-events.md)
- [竞品对标、技术债清单与演进路线图](./docs/roadmap/evolution.md)

## 运行测试

```bash
npm test
```

## 开源协议

[MIT](./LICENSE)
