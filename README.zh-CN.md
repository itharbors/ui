# `@itharbors/ui`

[![CI Status](https://github.com/itharbors/ui/actions/workflows/ci.yaml/badge.svg)](https://github.com/itharbors/ui/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-success.svg)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [AI 与开发护栏 (`AGENTS.md`)](./AGENTS.md) · [AI 契约速查 (`llms.txt`)](./llms.txt) · [CEM v2.1.0 (`custom-elements.json`)](./custom-elements.json) · [领域蓝图 (`blueprints.json`)](./blueprints.json)

**零第三方运行时依赖、框架无关、Skeleton-first（极简线框基态）的原生 Web Components（`<v-*>`）通用 UI 框架与重交互引擎（`<v-tree>`、`<v-graph>`）。**

> **核心设计哲学 —— “给 UI 的框，把视觉样式权交给上层”**：组件专注于内聚最难复用的底层能力——语义化 DOM 解剖结构、键盘与焦点状态机、WAI-ARIA 无障碍语义、Top Layer 视口避障浮层定位、十万级节点虚拟化滚动以及三层混合渲染节点图画布；默认仅附带零侵入的极简线框基态，上层业务可通过 CSS 变量、`::part()`、`<slot>` 或 `registerStyle()` 自由定制任意视觉语言。

---

## Workspace 子包矩阵（`element/*`）

| npm 包名 | 目录 | 组件 / 职责范围 | 实测净 Gzip（`own` / `+core`） | 构建期体积红线 |
| :--- | :--- | :--- | :--- | :--- |
| `@itharbors/ui-core` | [`element/core`](./element/core) | `BaseElement`、`ShadowCache`、`DataManager`、`registerStyle`、`setTheme` 及防 SSR FOUC 静态 `./theme.css`（`0.43 KB`，`@layer ui-base`） | `3.49 KB` | `<= 3.50 KB` |
| `@itharbors/ui-primitives` | [`element/primitives`](./element/primitives) | 首批 10 个通用线框 UI 原子组件（`<v-text>` .. `<v-select>`），支持子路径、`./pure` 与 `./jsx` 导出 | `8.65 KB`（`11.44 KB`） | `<= 10.00 KB` |
| `@itharbors/ui-themes` | [`element/themes`](./element/themes) | 可插拔纯 CSS `@layer` 主题皮肤包（`modern.css`、`cyber.css`、高密度编辑器 `ide.css`、聚合切换 `skins.css`）+ `setSkin` | `0.59 KB`（CSS: `0.93 ~ 2.32 KB`） | `<= 1.50 KB` |
| `@itharbors/ui-tree` | [`element/tree`](./element/tree) | `<v-tree>` / `<v-tree-item>` —— 十万级固定 DOM 池虚拟滚动树、100 万像素高度归一化、过滤与受控拖拽 | `6.06 KB`（`8.93 KB`） | `<= 7.00 KB` |
| `@itharbors/ui-graph` | [`element/graph`](./element/graph) | `<v-graph>` / `<v-graph-node>` / `<v-graph-node-param>` —— 三层混合节点画布、正交/贝塞尔连线及流程图/UML 类图主题 | `15.24 KB`（`18.07 KB`） | `<= 16.50 KB` |
| `@itharbors/ui-cli` | [`element/cli`](./element/cli) | 零依赖 Agent-Ready CLI（`itharbors-ui`）与本地 `stdio` MCP Server（`search`、`component`、`blueprint`、`build`、`init`、`mcp`） | Node CLI（`0 deps`） | — |

---

## `@itharbors/ui-primitives`（Batch 1 —— 10 个通用原子组件）

| 子路径 | 标签名 | 所属分类 | 焦点模型 | 净 Gzip | 核心封装能力 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `./text` | `<v-text>` | 排版与展示 | `Non-Focusable` | `0.60 KB` | 语义色阶映射、字号/字重梯度、内联等宽 `code`、单行省略 `truncate` |
| `./panel` | `<v-panel>` | 布局与容器 | `Non-Focusable` | `0.78 KB` | `header / body / footer` 三段式容器框，空插槽自动隐藏，支持 `padding="none"` 纯弹性盒 |
| `./divider` | `<v-divider>` | 布局与容器 | `Non-Focusable` | `0.69 KB` | 水平/垂直分割线（`role="separator"`）、`dashed` 虚线及居中嵌字标签 |
| `./button` | `<v-button>` | 动作触发 | `Host-Focusable` | `1.50 KB` | `Enter`/`Space` 键盘激活、`disabled`/`loading` 硬拦截、宿主 `<form>` 原生提交/重置联动 |
| `./input` | `<v-input>` | 表单录入 4A | `Delegated-Focus` | `1.49 KB` | 受控/非受控值同步、`prefix`/`suffix` 插槽、一键清空 `clearable` 与焦点/校验状态反射 |
| `./number` | `<v-number>` | 表单录入 4A | `Delegated-Focus` | `2.00 KB` | 浮点精度安全 `min/max/step/precision`、键盘/按钮步进及 `prefix` 横向拖拽微调（`scrub`） |
| `./checkbox` | `<v-checkbox>` | 表单选择 4B | `Host-Focusable` | `1.10 KB` | 勾选与半选（`indeterminate`）三态切换、`Space` 键响应及 `aria-checked="mixed"` 同步 |
| `./switch` | `<v-switch>` | 表单选择 4B | `Host-Focusable` | `0.99 KB` | 轨道/滑块二元开关（`role="switch"`），支持 `Space` 与 `Enter` 切换 |
| `./popup` | `<v-popup>` | 浮层与定位 | `Non-Focusable` | `1.85 KB` | 零依赖锚点定位、Top Layer `popover="manual"` 层级逃逸（防 `overflow:hidden` 裁切）、自动 `flip` 与 `shift` |
| `./select` | `<v-select>` | 表单选择 4B | `Host-Focusable` | `2.49 KB` | 基于 `<v-popup>` 的下拉单选框，支持声明式 `<option>` 或 JS `options` 及完整键盘无障碍导航 |

### 三种按需导入方式

```ts
// 1. 单组件子路径按需自动注册（生产环境首选，物理隔离未引用组件）
import '@itharbors/ui-primitives/button';
import '@itharbors/ui-primitives/select';

// 2. 纯类零副作用导入（原生 ESM 与 CJS 均 100% Tree-shakeable，适用于二次继承扩展或受控延迟注册）
import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure';
defineButton();

// 3. 全量便捷入口（一次性幂等注册全部 10 个原语，适用于快速原型或工作台）
import '@itharbors/ui-primitives';
```

---

## 四层开放样式定制契约

严禁尝试用外部后代选择器硬穿透 Shadow DOM。全系组件提供由轻到重的四层标准换肤通道（详见 [`docs/architecture/styling-contract.md`](./docs/architecture/styling-contract.md)）：

1. **Layer 1 — `--ui-*` CSS 设计令牌**：在全局或局部容器覆盖 `--ui-color-*`、`--ui-radius`、`--ui-font-size`、`--ui-line-height` 等变量，通过 `@itharbors/ui-core` 的 `setTheme('light' | 'dark')` 一键切换明暗双主题。
2. **Layer 2 — 标准 `::part()`、`exportparts` 与宿主状态属性反射**：直接针对公开部件（`base`、`input`、`trigger`、`control`、`track`、`thumb`、`popup`、`option`、`header`、`body`、`footer`）配合宿主反射布尔状态属性（`[focused]`、`[active]`、`[disabled]`、`[readonly]`、`[checked]`、`[indeterminate]`、`[open]`、`[invalid]`、`[loading]`、`[filled]`/`[empty]`）定制任意皮肤：
   ```css
   v-button::part(base) {
     border-radius: 999px;
     font-weight: 600;
   }
   v-input[focused]::part(base),
   v-select[open]::part(trigger) {
     border-color: #6366f1;
     box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
   }
   ```
3. **Layer 3 — 命名 `<slot>` 投射与声明式模板定制**：向 `prefix`/`suffix`/`header`/`footer` 插槽投射业务节点（保留外部 CSS 作用域），或使用 `<v-tree-item>` 声明式行模板（配合 `registerUpdateItem`）及 `<v-graph>` 的 `registerNode` / `registerLine`。
4. **Layer 4 — Constructable Stylesheet 注入逃生舱**：调用 `$el.registerStyle(cssText)`（单实例级）或 `ElementClass.registerClassStyle(cssText)`（组件类级）向 Shadow DOM 合并 `CSSStyleSheet`。

### 官方可插拔纯 CSS 主题包（`@itharbors/ui-themes`）与防 SSR FOUC 静态令牌

```ts
// 用法 ①：单主题零属性直引即默认生效（天然适配 Light/Dark，配合 theme.css 零首屏闪烁）
import '@itharbors/ui-core/theme.css';   // 可选：SSR / 静态页 <head> 预载基础令牌
import '@itharbors/ui-themes/ide.css';   // 高密度 Web IDE / Inspector 编辑器皮肤（或 modern.css / cyber.css）

// 用法 ②：聚合引入 skins.css 并通过 data-ui-skin="wireframe|modern|cyber|ide" 同页动态切换
import '@itharbors/ui-themes/skins.css';
import { setSkin } from '@itharbors/ui-themes';
setSkin('ide');
```

---

## IDE / 编辑器领域组合蓝图与零依赖 Agent CLI / MCP Server（`@itharbors/ui-cli`）

[`blueprints.json`](./blueprints.json) 提供 **13 套可独立运行的通用与编辑器组合样板**，100% 基于当前已发布的 15 个真实 `<v-*>` 元素与 `@itharbors/ui-themes` 构建（预览站 `http://localhost:4000/#/blueprints` 内置真实挂载的 Live Stage）：

- **`ide-workbench-shell`**：三栏 Web IDE 工作台（左侧 `<v-tree>` 资源大纲 + 中央 `<v-graph>` 节点画布与工具栏 + 右侧 `<v-panel>` 属性检查器选中同步联动）。
- **`property-inspector`**：高精度属性检查器面板（`<v-panel>` + `<v-divider>` 分组、`<v-number scrub>` 坐标/尺寸横向拖拽微调、`<v-input clearable>` `[invalid]` 校验反馈、`<v-select>` 与 `<v-switch>` / `<v-checkbox>` 状态开关）。
- **`tree-graph-sync`**：大纲树与节点画布双向联动工作台（`<v-tree selection-mode="multiple" draggable-items>` 过滤/拖拽重排/选中定位与 `<v-graph auto-delete>` 受控 `node-connected` 连线落盘双向同步）。
- **`floating-command-toolbar`**：Top-Layer 悬浮快捷命令面板（`<v-popup>` `popover="manual"` 突破 `overflow: hidden` 裁切 + `<v-input type="search" clearable>` 检索过滤 + `<v-button>` 快捷动作派发）。
- **`schema-flow-builder`**：可视化流程图 / 类图建模与 JSON 序列化工作台（`flow-chart` / `class-diagram` 预设切换、`exportGraph()` / `importGraph()` 闭环及 `setTheme` + `setSkin` 切换）。
- **`status-feedback` · `segmented-filter` · `textarea-field`** — 状态反馈、分段筛选与多行字段。参见[元素准入准则](docs/architecture/composition.md)。
- **`toggle-toolbar` · `tab-panels`** — 标签页与工具栏共享方向键导航。
- **`popup-controls` · `split-layout` · `confirm-copy`** — 浮层与菜单、可调分栏、确认框与复制反馈。

[布局与局部密度](./docs/architecture/composition.md#布局与局部密度)支持横排、堆叠和响应式网格。运行 `npx @itharbors/ui-cli blueprint tab-panels --density compact --json` 获取紧凑版标签页。

在 `#/blueprints` 打开「拼装蓝图」，或运行 `npx @itharbors/ui-cli blueprint tab-panels textarea-field --layout grid --json`。重复的蓝图会生成独立实例。

### 零依赖 CLI 与本地 `stdio` MCP Server

```bash
# 中英双语跨 15 个组件、30 个令牌、4 套皮肤与 13 套蓝图加权搜索
npx @itharbors/ui-cli search "拖拽微调" --json
npx @itharbors/ui-cli component v-graph --json
npx @itharbors/ui-cli blueprint ide-workbench-shell

# 自然语言需求 -> 结构化 Composition Kit（推荐蓝图 + 皮肤 + 导入语句 + 元素职责 + 防踩坑护栏）
npx @itharbors/ui-cli build "带大纲树与属性检查器的节点图工作台" --json

# 在下游业务仓库幂等注入/更新 AGENTS.md 受管标记块（绝不破坏标记块外的用户自定义内容）
npx @itharbors/ui-cli init --dir ./my-app --skin ide
```

在任意支持 MCP（Model Context Protocol）的 AI 编辑器或 Agent 客户端中接入本地 `stdio` 服务端（暴露 `ui_search`、`ui_get_component`、`ui_get_tokens`、`ui_list_blueprints`、`ui_get_blueprint`、`ui_compose_kit` 6 个工具及 `ui://contract/*` 3 个契约资源）：

```json
{
  "mcpServers": {
    "itharbors-ui": {
      "command": "npx",
      "args": ["-y", "@itharbors/ui-cli", "mcp"]
    }
  }
}
```

---

## 快速体验：本地构建、文档与交互预览站

```bash
# 1. 克隆仓库并安装工作区依赖
git clone https://github.com/itharbors/ui.git
cd ui
npm install

# 2. 按拓扑序构建全仓子包（含内联模板压缩、esbuild 压缩与 Gzip 体积红线校验）
npm run build

# 3. 启动本地设计系统文档与交互预览工作台（默认 http://localhost:4000）
npm start
# （等价命令：`npm run server`；无头/不自动打开浏览器：`NO_OPEN=1 PORT=4000 node ./scripts/server.js`）
```

本地预览服务（`scripts/server.js`）包含：
- **瑞士极简蓝图风设计系统与交互沙盒（`http://localhost:4000/`）**：由构建期生成的 CEM（`custom-elements.json`）与 [`blueprints.json`](./blueprints.json) 同源驱动，支持全局 `Light / Dark` 明暗切换与 `@itharbors/ui-themes` 四套皮肤（`Wireframe / Modern / Cyber / IDE`）实时对比、**13 套 `#/blueprints/<id>` 实时可交互组合蓝图舞台**、Tab 焦点序列追踪条、10 个原子组件的独立属性拨杆与实时事件控制台、**3 场景 `<v-tree>` 工作台（含 10 万节点虚拟滚动压测）**，以及 **5 场景 `<v-graph>` 工作台（含千节点压测与 JSON 实时导入导出）**。
- **机器可读契约路由**：`/llms.txt`、`/custom-elements.json`、`/blueprints.json`、`/primitives/custom-elements.json`、`/tree/custom-elements.json`、`/graph/custom-elements.json`。
- **独立示例页直连路由**：`/primitives/gallery.html`、`/primitives/wireframe-graph.html`、`/tree/tree.html`、`/tree/custom.html`、`/graph/flow.html`、`/graph/class.html`、`/graph/custom.html`。

### 最小示例：使用 `<v-graph>` 渲染通用骨架节点与正交连线

```html
<v-graph auto-delete style="width: 100%; height: 420px;"></v-graph>

<script type="module">
  import '/graph/ui-graph.esm.js';

  const graph = document.querySelector('v-graph');
  const src = graph.addNode({
    type: 'node',
    position: { x: -160, y: 0 },
    details: { title: '输入源', outputs: [{ name: 'out', label: 'stream' }] },
  });
  const sink = graph.addNode({
    type: 'node',
    position: { x: 140, y: 0 },
    details: { title: '转换节点', inputs: [{ name: 'in', label: 'stream' }] },
  });

  graph.addLine({
    type: 'orthogonal',
    details: {},
    input: { node: src, param: 'out' },
    output: { node: sink, param: 'in' },
  });

  graph.addEventListener('node-connected', (e) => graph.addLine(e.detail.line));
</script>
```

---

## 设计文档库（`docs/` 唯一事实源）与 AI 护栏

[`docs/`](./docs/README.md) 目录是本仓库**唯一的架构与组件设计事实源（Single Source of Truth）**：

- **AI 与研发护栏速查**：[`AGENTS.md`](./AGENTS.md)
- **设计文档库总索引与维护准则**：[`docs/README.md`](./docs/README.md)
- **总体架构与工程规范**：
  - [系统总体架构与工程规范](./docs/architecture/overview.md)
  - [节点分类、元素分类与交互行为矩阵](./docs/architecture/taxonomy.md)
  - [四层开放样式定制契约与包体控制规范](./docs/architecture/styling-contract.md)
  - [本地预览与文档测试站设计规范](./docs/architecture/preview-site.md)
- **组件详细设计规范**：
  [`@itharbors/ui-core` 底座](./docs/components/core.md) · [`@itharbors/ui-primitives` 通用原语](./docs/components/primitives.md) · [`@itharbors/ui-tree` 树形视图](./docs/components/tree.md) · [`@itharbors/ui-graph` 核心架构](./docs/components/graph.md) · [`@itharbors/ui-graph` 数据与事件协议](./docs/components/graph-events.md)
- **演进规划**：[竞品对标、技术债清单与演进路线图](./docs/roadmap/evolution.md)

## 测试与 CI 验证

```bash
npm test             # 自动发现并执行 element/*/test/**/*.spec.js 与 test/cem.spec.js 全部 Mocha 单测与契约校验
npm run test:browser # 启动本地服务并在真实无头 Chromium 中运行四层样式计算值、键盘无障碍 (a11y) 与重引擎 E2E 门禁
npm run test:packages # 离线安装六个本地包并检查导出
npx playwright-core install firefox webkit
npm run test:browsers # 构建后依次运行 Chromium、Firefox、WebKit
npm run ci           # 完整依赖安装 + 拓扑构建（含 CEM 生成与 Gzip 体积门禁） + 全量单测 + 真机浏览器测试
```

## 开源协议

[MIT](./LICENSE)
