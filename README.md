# `@itharbors/ui`

[![CI Status](https://github.com/itharbors/ui/actions/workflows/ci.yaml/badge.svg)](https://github.com/itharbors/ui/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg)

[English](./README.md) · [简体中文](./README.zh-CN.md)

Lightweight, framework-agnostic Web Components UI library written in TypeScript — featuring a custom-element foundation, tree/list view, and an extensible node-graph canvas (`<v-graph>`).

> **Status**: Experimental source repository (not published to npm yet). Clone and build locally to preview interactive examples or vendor individual element bundles.

## Components (`element/`)

| Sub-package | Element / Scope | Highlights |
| :--- | :--- | :--- |
| [`element/core`](./element/core) | Base Custom Element | Shadow DOM lifecycle, reactive theme tokens, and base styling primitives |
| [`element/tree`](./element/tree) | `<v-tree>` / `<v-tree-item>` | Collapsible tree, flat list, and custom-rendered hierarchy views ([examples](./element/tree/example)) |
| [`element/graph`](./element/graph) | `<v-graph>` | Pan/zoom canvas, customizable nodes, directional ports (`node-param`), and curved links for flowcharts & class diagrams ([examples](./element/graph/example)) |

## Quick Start (Local Preview & Build)

```bash
# 1. Clone the repository
git clone https://github.com/itharbors/ui.git
cd ui

# 2. Install root & sub-element dependencies and build ESM bundles
npm install
npm run build

# 3. Start the local preview server to try interactive Graph & Tree demos
npm run server
```

## Example: Rendering a Flowchart with `<v-graph>`

```html
<v-graph type="flow-chart" style="width: 100%; height: 480px;"></v-graph>

<script type="module">
  import './flow-chart.esm.js';

  const graph = document.querySelector('v-graph');
  graph.data.setProperty('nodes', [
    { id: 'start', x: 80, y: 120, title: 'Input' },
    { id: 'end', x: 340, y: 120, title: 'Output' },
  ]);
</script>
```

See [`element/graph/example/`](./element/graph/example) (`flow.html`, `class.html`, `custom.html`) and [`element/tree/example/`](./element/tree/example) for complete runnable demos.

## Design Documentation (`docs/`)

The [`docs/`](./docs/README.md) directory is the **Single Source of Truth (SSOT)** for architecture, component specifications, event protocols, and roadmap planning:

- [Documentation Index & Governance](./docs/README.md)
- [System Architecture & Engineering Conventions](./docs/architecture/overview.md)
- Component Specs: [`ui-core`](./docs/components/core.md) · [`ui-tree`](./docs/components/tree.md) · [`ui-graph` Architecture](./docs/components/graph.md) · [`ui-graph` Data & Events](./docs/components/graph-events.md)
- [Competitive Landscape & Evolution Roadmap](./docs/roadmap/evolution.md)

## Testing

```bash
npm test
```

## License

[MIT](./LICENSE)
