# 竞品对标、架构技术债与演进路线图

- **设计状态**：规划
- **归属**：跨包演进

本文档记录 `@itharbors/ui` 在同类技术生态中的定位边界、早期版本局限（历史基线），以及分阶段架构演进计划。下方对标、包体和测试数为阶段记录。现行实现见[归属索引](../README.md)。未勾选的标签名是候选，需按[组合准入规则](../architecture/composition.md)重新评估。

---

## 1. 生态定位与竞品矩阵

`@itharbors/ui` 聚焦于 **零依赖、跨框架的 Web IDE / 可视化编辑器重交互组件**，与主流方案的差异化边界如下：

| 组件域 | 代表竞品 | 竞品核心特征与局限 | `@itharbors/ui` 差异化优势 |
| :--- | :--- | :--- | :--- |
| **节点图画布 (`<v-graph>`)** | **XYFlow** (React/Svelte Flow) | 生态最完善，但强绑定 React/Svelte 框架运行时 | 原生 Custom Elements，可在任意框架、Electron 或原生 Webview 中直接挂载 |
| | **AntV X6 / LogicFlow** | 企业级流程图/BPMN 功能齐全，但包体大、全局 CSS 易与复杂节点冲突 | 三层混合渲染（Canvas 网格 + SVG 连线 + Shadow DOM 节点），节点样式天然隔离 |
| | **Rete.js / LiteGraph.js** | Rete 概念抽象重；LiteGraph 纯 Canvas 渲染难以嵌入富 DOM 表单控件 | 节点本身即为标准 Shadow DOM Web Component，可自由嵌入任意 HTML/UI 控件 |
| **层级树视图 (`<v-tree>`)** | **Shoelace (`<wa-tree>`) / `@vscode-elements`** | 基于 Lit，视觉与无障碍较完善，但采用嵌套 DOM，数千节点即出现性能瓶颈 | 内置扁平化缓存 + 固定 DOM 池虚拟滚动 + **100 万像素滚动高度归一化**，支持十万级大纲节点 |
| **组件底座 (`ui-core`)** | **Lit (`LitElement`)** | 工业级标准（~5KB）、支持 `adoptedStyleSheets` 与微任务批处理更新 | ~230 行极简零依赖实现，完全自主可控，无外部版本升级包袱 |

---

## 2. 初始技术债复盘（均已在 Phase 0 解决）

> 以下为 `0.1.0` 初始巡检识别的历史技术债基线，现已全部在 **Phase 0** 架构升级中修复并由单测覆盖，保留作架构演进对照记录：

### 2.1 `<v-graph>` 交互与渲染局限
1. **平移与拖拽时隐藏连线**：`element/graph/source/element/graph/utils.ts` 在画布平移（鼠标中/右键拖拽）和节点拖拽时对 `#lines` 设置 `hidden`，导致交互过程中连线消失（其中画布平移因 `#dom-box` 整体做 CSS `transform`，实际无需隐藏或重算连线）。
2. **滚轮缩放中心与高分屏清晰度**：
   - `wheel` 事件固定以 `±0.05` 步进修改 `scale`，未以鼠标当前光标点为锚点补偿 `offset`，也未区分触控板双指捏合与双指滚屏。
   - `resizeCanvas` 未按 `window.devicePixelRatio` 放大物理像素缓冲区，Retina 屏幕下网格线条发虚。
3. **连线预览坐标参考系跳变**：`startConnect` 的 `mousemove` 使用了 `event.offsetX / offsetY`，当鼠标经过画布内其他节点上方时，`offsetX` 变为相对子元素的局部坐标，导致预览连线跳变。
4. **`addLine` 硬编码 `setTimeout(..., 20)` 竞态**：由于 `addNode` 在 `requestAnimationFrame` 中异步挂载 DOM，`addLine` 依赖 20ms 延时等待节点与端口尺寸就绪，批量加载大图时存在时序风险。
5. **全量 `getBoundingClientRect()` 布局回流**：每次节点移动或框选均遍历节点/端口实时读取 `getBoundingClientRect()` 并重绘全部边，缺乏节点尺寸缓存与邻接边局部更新索引。
6. **事件冒泡与取消选中一致性**：
   - `clearAllBlockSelected` 在 `$node` 而非 `$graph` 宿主上派发 `node-unselected`；`clearAllLineSelected` 在 `shadowRoot` 而非 `$graph` 宿主上派发 `line-unselected`，与单击选中时的派发目标不一致。
   - 框选（`selectBox`）直接修改 `$node.setProperty('selected', ...)`，尚未统一触发 `node-selected / node-unselected` 外部通知事件。

### 2.2 `<v-tree>` 与 `ui-core` 局限
1. **`BaseElement` 样式重复解析**：每个实例均通过 `shadowRoot.innerHTML = '<style>...</style>'` 注入样式，未利用 `CSSStyleSheet` + `adoptedStyleSheets` 共享样式表。
2. **`DataManager.setAttribute` 双重回调**：对 `observedAttributes` 中的属性调用 `data.setAttribute` 时，`root.setAttribute` 触发一次 `attributeChangedCallback`，随后又手动调用一次 `emitAttribute`。
3. **SSR / 无 DOM 环境兼容性**：`element/core/source/theme.ts` 在模块导入顶层直接操作 `document.head`，导致在 Node.js 环境直接导入时报错。
4. **`<v-tree>` 动态尺寸监听与安全转义**：
   - `updateMaxDisplayLine()` 仅在 `onInit` 首帧执行一次，缺少 `ResizeObserver` 响应容器高度变化，且虚拟列表上下缺少 Overscan 缓冲行。
   - 默认 `updateItem` 使用 `$name.innerHTML = data.name` 而非 `textContent`，存在特殊字符（如 `<T>`）渲染截断与 XSS 隐患。

### 2.3 工程化与测试基线
1. **构建编排非 Workspace 化**：`scripts/build.js` 逐子目录运行 `npm install`，导致子包从远端 npm 拉取 `@itharbors/ui-core` 而非链接本地工作区源码，且未校验子进程失败退出码。
2. **元数据与协议统一**：子包 `package.json` 的 `license` 字段仍为 `ISC`（根仓库已统一为 `MIT`），缺少标准 `exports` 字段与 `custom-elements.json`（CEM）。
3. **测试覆盖缺口**：`element/core/test/base.spec.js` 与 `element/graph/test/base.spec.js` 尚无有效断言用例。

---

## 3. 分阶段演进路线图

### Phase 0（P0）：架构止血与核心模块全面现代化（已全部完成）
- [x] **Workspace 化构建改造**：已切换为 `npm workspaces`，实现本地 `@itharbors/ui-core` 源码直连、拓扑序构建、非零退出码拦截与全仓 `MIT` / `types` / `exports` 元数据对齐。
- [x] **`ui-core` 现代化升级**（**已落地实施**：详见 [`docs/components/core.md`](../components/core.md)）：已实现 `ShadowCache`（`adoptedStyleSheets` + `<template>` 缓存池与 `applyShadowContent`）、规范化首次挂载延迟生命周期与 `mountSignal`/`addDisposer` 自动清理、内置 `requestRender`/`onRender` 帧合并调度、修复 `DataManager.setAttribute` 重复触发、升级 SSR 安全明暗双主题令牌及 12 项 Mocha 单元测试。
- [x] **`<v-graph>` 核心架构、交互与性能升级**（**已落地实施**：详见 [`docs/components/graph.md`](../components/graph.md) 与 [`docs/components/graph-events.md`](../components/graph-events.md)）：
  - 视口体验：光标中心缩放（Zoom-to-Cursor）、`Space + 左键` 平移、Canvas `devicePixelRatio` 高分屏适配、明暗主题接入、`snapToGrid` 网格吸附及 `fitView / focusNode` 导航 API。
  - 性能与管线：基于 `ResizeObserver` 的 `GeometryCache` 内存尺寸缓存、取消平移/拖拽隐藏 `#lines`、基于邻接索引的关联边实时增量重绘、节点删除级联清理边，以及基于 `BaseElement.onRender` 的单帧确定性渲染管线（移除 `setTimeout(..., 20)`）。
  - 连线与事件：全面切换 `PointerEvent` 与 `clientX/Y` 修复坐标跳变，融合拖拽连线与点击-点击连线双手势，新增内置 `orthogonal` 圆角正交折线，统一所有公开事件由 `<v-graph>` 宿主派发并补齐 `id`、`selection-changed`、`delete-requested`、`exportGraph / importGraph` 序列化 API 及 8 项综合单元测试。
- [x] **`<v-tree>` 稳定性修复与完整 IDE 大纲能力**（**已落地实施**：详见 [`docs/components/tree.md`](../components/tree.md)）：已实现 `ResizeObserver` 动态尺寸监听与 `overscan` 缓冲行、常规高度精确行定位、默认 `textContent` 安全渲染与明暗双主题适配，并补齐单选/多选、四向键盘导航与 ARIA、关键字/函数过滤（`setFilter`）、受控拖拽重排意图事件（`item-drop`）及 31 项 Mocha 单元测试。

### Phase 1（P1）：通用 UI 骨架组件体系建设（分层组包 + 极致包体控制）
围绕 **[开放样式定制契约与包体控制规范](../architecture/styling-contract.md)**，将 `@itharbors/ui` 补齐为完整的通用无头/极简线框 UI 框架：

- [x] **Batch 1：核心排版、表单原子与浮层底座**（**已落地实施**：详见 [`docs/components/primitives.md`](../components/primitives.md)）：
  - `ui-core`（`3.50 KB gzip`）已扩展 `BaseElement.registerStyle` / `registerClassStyle` 与 `reflectState` 宿主状态属性反射。
  - `ui-graph` 全局 `*` 命名空间已内置无皮肤绑定的通用骨架节点 `node` 与 `text`。
  - 已新建 `@itharbors/ui-primitives`（支持 `./<component>` 子路径直引、`./pure` 纯类 Tree-shaking 与构建期 Gzip 体积校验），全部落地首批 10 个组件（`<v-text>`、`<v-panel>`、`<v-divider>`、`<v-button>`、`<v-input>`、`<v-number>`、`<v-checkbox>`、`<v-switch>`、`<v-popup>`、`<v-select>`），**10 个组件全量合计仅 `8.43 KB gzip`**，全仓 62 项 Mocha 单测全绿，并配备一键外部 CSS 换肤交互演示台。
- [ ] **Batch 2：容器布局、模态弹窗与菜单导航**（候选标签，已有部分组合替代方案）：
  - `<v-dialog>` / `<v-drawer>`（模态焦点陷阱、`Esc` 关闭栈）
  - `<v-menu>` / `<v-dropdown>`（含右键上下文菜单 `<v-context-menu>`，可直接与 `<v-tree>` / `<v-graph>` 组合）
  - `<v-tooltip>` / `<v-popover>`（复用 `<v-popup>` 底座）
  - `<v-tabs>` / `<v-tab-panel>`、`<v-collapse>`（折叠面板）、`<v-split>`（可拖拽分栏容器）
- [ ] **Batch 3：扩展录入、状态反馈与虚拟表格**（远期规划）：
  - `<v-textarea>`、`<v-radio-group>`、`<v-slider>`、`<v-tag>` / `<v-badge>`
  - `<v-toast>`（全局轻提示队列）、`<v-progress>` / `<v-spinner>`
  - `@itharbors/ui-table`（独立重组件包：高性能虚拟滚动表格 `<v-table>`）

### Phase 2（P2）：机器可读生态契约、可插拔主题体系、真机浏览器门禁与高阶画布能力
- [x] **基于 TypeScript AST 的标准 CEM（v2.1.0）、`llms.txt` 与 JSX 类型生态**（**已落地实施**）：
  - 构建期内置零第三方 AST 依赖的 `scripts/cem.js`，自动提取全仓 15 个 `<v-*>` 元素与 30 个 `--ui-*` 令牌，同源输出 `custom-elements.json`（根与各子包）、`llms.txt`、`HTMLElementTagNameMap` + React 19 / JSX `IntrinsicElements` 类型声明（`custom-elements-jsx.d.ts`）及预览站 `cem-data.js`，根除手写文档漂移。
- [x] **防 SSR FOUC 静态令牌与 `@itharbors/ui-themes` 纯 CSS 主题包**（**已落地实施**）：
  - `@itharbors/ui-core` 将 `THEME_CSS` 纳入 `@layer ui-base` 并新增静态导出 `./theme.css`（`0.43 KB gzip`，`ui-core.esm.js` `3.49 KB <= 3.50 KB gzip`）；新建零依赖 `@itharbors/ui-themes`（`ui-themes.esm.js` `0.59 KB gzip <= 1.50 KB`），建立 `ui-base < ui-themes < 业务无层 CSS` 三级级联契约，提供 `modern.css`、`cyber.css`、`ide.css`（高密度 Web IDE / Inspector 旗舰皮肤）及 `skins.css` 实时换肤包，并在预览站完成 `Wireframe | Modern | Cyber | IDE` Dogfooding。
- [x] **真实无头浏览器 E2E 与无障碍（a11y）自动化门禁**（**已落地实施**）：
  - 引入 `playwright-core` 复用本机/CI Chromium（`npm run test:browser` 并串联进 `npm run ci`），在真实 Blink 渲染引擎下自动化验证 Shadow DOM 四层样式与 4 套主题 `getComputedStyle`、`Delegated-Focus` 硬件 `Tab` 单次停靠、`Host-Focusable` 键盘激活、`<v-popup>` Top Layer `showPopover()` 层级逃逸、`<v-tree>` 十万节点虚拟滚动池与 `<v-graph>` 三层挂载及 `bubbles: false` 隔离。
- [x] **IDE / 可视化编辑器领域组合蓝图（`blueprints.json`）与零依赖 Agent-Ready CLI / 本地 MCP Server（`@itharbors/ui-cli`）**（**已落地实施**）：
  - 基于当前已发布的 15 个真实 `<v-*>` 元素建立同源 [`blueprints.json`](../../blueprints.json)（同步索引至 `llms.txt` 与预览站 `/blueprints.json` 及 `#/blueprints/<id>` 实时可交互舞台），落地 `ide-workbench-shell`、`property-inspector`、`tree-graph-sync`、`floating-command-toolbar`、`schema-flow-builder` 5 套高密度编辑器组合样板。
  - 新建 100% 零第三方运行时依赖的 `element/cli`（`@itharbors/ui-cli` `0.1.0`，`bin: itharbors-ui`），内置构建期自动同步的自包含 `data/` 契约快照与本地 `node_modules/@itharbors/ui-*` 版本对齐感知，提供 `search`、`component`、`tokens`、`themes`、`blueprint`、`build`（中英文自然语言组合套件生成）、`init`（`AGENTS.md` 受管标记块幂等注入）与 `mcp`（兼容换行分隔 JSON-RPC 与 `Content-Length` 帧格式的本地 `stdio` MCP Server）。
- [x] **`2c38f1f` 通用组合与交付工具**：在首批 5 套编辑器示例之外新增 8 套 [Composition 蓝图](../architecture/composition.md#首批可运行参考)。原生 textarea、dialog、button 与现有元素配合五个独立行为模块，覆盖部分 Batch 2 / 3 的使用场景。补齐布局、局部密度、预览拼装、[CLI 和 MCP](../tooling/cli-mcp.md) 重复实例、离线安装和多浏览器复测入口。
- [ ] **`<v-graph>` 高阶大规模与编辑辅助能力**：视口外裁剪（Viewport Culling）、拖拽智能对齐参考线（Alignment Guides）、可插拔 Undo/Redo 历史栈、子图分组嵌套、`<v-graph-minimap>` 小地图及 `elkjs` / `dagre` 自动布局集成范例。
