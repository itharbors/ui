# `AGENTS.md` — `@itharbors/ui` AI 与工程护栏规范

本文件为 AI Coding Agents 与人类开发者提供高密度契约指南，同时覆盖 **场景一：维护 `@itharbors/ui` 本仓库** 与 **场景二：在下游业务应用中消费 `@itharbors/ui*`**。执行任何代码生成、重构或集成前必须遵守以下规范。

---

## 1. 项目核心定位与技术底线

新增 UI 需求先按[元素准入与组合复用](./docs/architecture/composition.md)评估并记录选型依据。

- **核心定位**：**零第三方运行时依赖（Zero Runtime Dependencies）**、**框架无关（Framework-Agnostic）**、**Skeleton-first（极简线框基态，“给 UI 的框，把视觉样式权交给上层”）** 的原生 Web Components（`<v-*>`）通用原语库与重交互引擎（十万级虚拟滚动树 `<v-tree>`、三层混合渲染节点图 `<v-graph>`）。
- **原生标准技术栈**：100% 基于浏览器标准 Custom Elements v1、Shadow DOM（`mode: 'open'`）、Constructable Stylesheets（`adoptedStyleSheets`）、Popover Top Layer 与 TypeScript 构建；无缝运行于原生 HTML、React、Vue、Svelte、Electron 及各类 IDE Webview。
- **零外部运行时依赖红线**：严禁在任何子包 `dependencies` 中引入第三方运行时库（如 Lit、`@floating-ui/dom`、d3 等）；所有跨组件基础设施统一沉淀至 `@itharbors/ui-core`。
- **SSR / 无 DOM 导入安全**：模块加载顶层严禁直接访问 `window`、`document` 或 `HTMLElement` 原型方法；全局主题注入与 DOM 访问必须延迟至浏览器端 `registerElement()` 或组件挂载生命周期内执行。

---

## 2. `docs/` 唯一事实源（SSOT）架构治理与索引

> **治理铁律**：仓库根目录下的 [`docs/`](./docs/README.md) 是全仓**唯一的架构与组件设计事实源（Single Source of Truth）**。

1. **禁止分散重复**：`element/*` 子包内严禁新建独立 `design/` 目录，严禁在子包 README 或代码注释中复制粘贴完整协议表；其余文档统一通过相对链接引用 `docs/`。
2. **Design-First 与同步更新**：凡涉及公共 `<v-*>` 标签增删、Observed Attributes、JS Properties / 公共方法、`::part()` / `<slot>` 解剖结构、`CustomEvent` 事件名或 `detail` 结构、核心渲染管线、以及 Gzip 体积预算的变更，**必须在同一变更集中同步更新 `docs/` 对应文档**。
3. **关键 SSOT 文档索引**：
   - [`docs/README.md`](./docs/README.md)：设计文档库总导航与维护准则
   - [`docs/architecture/overview.md`](./docs/architecture/overview.md)：总体架构、四层分包拓扑、`v-` 命名约定与构建/预览/测试管线
   - [`docs/architecture/taxonomy.md`](./docs/architecture/taxonomy.md)：5 类 DOM 渲染节点 + 5 类画布拓扑节点、6 大正交元素分类、4 种标准焦点模型（`Non-Focusable` / `Host-Focusable` / `Delegated-Focus` / `Composite-Roving-Focus`）及键盘/ARIA 行为矩阵
   - [`docs/architecture/styling-contract.md`](./docs/architecture/styling-contract.md)：四层开放样式定制契约、子路径按需导出、`sideEffects` 摇树治理与 Gzip 体积红线预算
   - [`docs/architecture/preview-site.md`](./docs/architecture/preview-site.md)：瑞士极简蓝图风本地预览与文档测试站规范（简单元素 Playground 模板 A + 复杂引擎 Studio 工作台模板 B）
   - 组件详细规范：[`docs/components/core.md`](./docs/components/core.md) · [`docs/components/primitives.md`](./docs/components/primitives.md) · [`docs/components/tree.md`](./docs/components/tree.md) · [`docs/components/graph.md`](./docs/components/graph.md) · [`docs/components/graph-events.md`](./docs/components/graph-events.md)
   - [`docs/roadmap/evolution.md`](./docs/roadmap/evolution.md)：竞品对标、技术债基线复盘与 Phase 0 / 1 / 2 演进路线图

---

## 3. Workspace 子包拓扑（`workspaces: ["element/*"]`）与机器可读契约

- **机器可读契约（`npm run build` 自动同源生成，严禁手改漂移）**：
  - [`custom-elements.json`](./custom-elements.json) & `element/{primitives,tree,graph}/custom-elements.json`：标准 **Custom Elements Manifest v2.1.0**（15 个 `<v-*>` 元素完整属性/方法/部件/插槽/反射状态/事件与 30 个 `--ui-*` 令牌）。
  - [`blueprints.json`](./blueprints.json)：13 套通用控件与编辑器组合蓝图事实源（`ide-workbench-shell`、`property-inspector`、`tree-graph-sync`、`floating-command-toolbar`、`schema-flow-builder`、`status-feedback`、`segmented-filter`、`textarea-field`、`popup-controls`、`split-layout`、`confirm-copy`、`toggle-toolbar`、`tab-panels`，仅引用真实 `<v-*>` 元素并附完整可运行 HTML + ESM 代码模板）。
  - [`llms.txt`](./llms.txt)：面向 AI Coding Agents 的高信噪比单文件契约速查（含 15 个元素、30 个令牌、护栏及 13 套 Blueprints 索引；预览站同步暴露 `/llms.txt`、`/custom-elements.json` 与 `/blueprints.json`）。
  - [`custom-elements-jsx.d.ts`](./custom-elements-jsx.d.ts) & `element/{primitives,tree,graph}/custom-elements-jsx.d.ts`（子路径 `./jsx`）：`HTMLElementTagNameMap` 与 TypeScript / React 19 `JSX.IntrinsicElements` 强类型声明。
  - `element/cli/data/{custom-elements.json,blueprints.json,llms.txt}`：`npm run build` / `npm run cem` 自动字节级同步的自包含契约快照，保障 `@itharbors/ui-cli` 独立发布打包完整且零陈旧。

| 子包路径 | npm 包名 | 注册自定义元素 | 产物形态 | 核心职责 |
| :--- | :--- | :--- | :--- | :--- |
| `element/core` | `@itharbors/ui-core` | —（提供 `registerElement`） | `dist/` (CJS + `.d.ts`) + `bundle/{ui-core.esm.js,theme.css}` | `BaseElement` 生命周期、`ShadowCache`、`DataManager` 双通道与 `onRender` 帧合并、`registerStyle`、`reflectState`、`setTheme` 及防 SSR FOUC 静态 `./theme.css` |
| `element/primitives` | `@itharbors/ui-primitives` | `<v-text>` `<v-panel>` `<v-divider>` `<v-button>` `<v-input>` `<v-number>` `<v-checkbox>` `<v-switch>` `<v-popup>` `<v-select>` | `dist/` + `bundle/*.esm.js` + `bundle/pure.esm.js` + `custom-elements.json` | 通用线框 UI 骨架原语集，支持 `./<name>` 子路径按需注册、`./pure` 零副作用纯类 Tree-shaking 与 `./jsx` 类型 |
| `element/themes` | `@itharbors/ui-themes` | —（纯 CSS `@layer` 皮肤 + `setSkin`） | `dist/` + `bundle/{ui-themes.esm.js,modern.css,cyber.css,ide.css,skins.css}` | 零依赖可插拔纯 CSS 主题包（`modern`、`cyber`、编辑器高密度 `ide` 及多皮肤切换 `skins.css`），支持单引默认生效或 `data-ui-skin` 动态切换 |
| `element/tree` | `@itharbors/ui-tree` | `<v-tree>` `<v-tree-item>` | `dist/` + `bundle/ui-tree.esm.js` + `custom-elements.json` | 十万级固定 DOM 池虚拟滚动树、100 万像素高度归一化、单选/多选、四向键盘漫游、过滤与受控拖拽重排 |
| `element/graph` | `@itharbors/ui-graph` | `<v-graph>` `<v-graph-node>` `<v-graph-node-param>` | `dist/` + `bundle/{ui-graph,flow-chart,class-diagram}.esm.js` + `custom-elements.json` | 三层混合渲染（HiDPI Canvas + SVG + Shadow DOM）节点画布、二级通配符注册表、几何缓存、邻接边增量更新与 JSON 导入导出 |
| `element/cli` | `@itharbors/ui-cli` | —（`bin: itharbors-ui`） | `bin/itharbors-ui.js` + `dist/` + `data/*` | 零外部运行时依赖的 Agent-Ready CLI（`search`、`component`、`tokens`、`themes`、`blueprint`、`build`、`init`、`manifest`）与本地 `stdio` MCP Server（`itharbors-ui mcp`） |

---

## 4. Web Components AI / 开发硬性护栏（本仓研发 & 下游消费通用）

### 4.1 严禁硬穿透 Shadow DOM，严格遵循四层开放样式契约

- **绝对禁止**：
  - 在外部全局 CSS 中编写诸如 `v-button div`、`v-input input`、`v-select .option` 或废弃的 `/deep/`、`>>>`、`::ng-deep` 企图穿透 Shadow DOM（浏览器标准会直接忽略，样式 100% 失效）。
  - 通过外部 JS 强行篡改组件 `shadowRoot.innerHTML` 或依赖未文档化的内部私有 DOM 节点类名。
  - 在维护本仓组件时，于 `HTMLStyle` 中硬编码业务色值或弥散大阴影（`box-shadow: 0 8px 24px ...`）；组件默认样式仅提供盒模型布局、对齐、光标与焦点环底线。
- **标准四层定制通道（由轻到重按需选用）**：
  1. **Layer 1 — `--ui-*` CSS 设计令牌（三级 `@layer` 级联：`ui-base < ui-themes < 业务无层 CSS`）**：`@itharbors/ui-core` 默认令牌位于 `@layer ui-base`，`@itharbors/ui-themes` 位于 `@layer ui-themes.*`；业务在 `:root`、`[data-ui-theme="dark"]` 或局部容器上编写常规未分层 CSS 覆盖 `--ui-color-bg`、`--ui-color-surface`、`--ui-color-surface-hover`、`--ui-color-surface-selected`、`--ui-color-border`、`--ui-color-grid`、`--ui-color-text`、`--ui-color-text-secondary`、`--ui-color-{primary|success|warn|danger}`、`--ui-radius`、`--ui-font-size`、`--ui-line-height`、`--ui-anim-duration` 即可自然优先生效；通过 `@itharbors/ui-core` 的 `setTheme('light' | 'dark')` 切换全局明暗模式。
  2. **Layer 2 — 标准 `::part()` + `exportparts` + 宿主状态属性反射**：
     - 使用统一解剖部件名（`base`、`control`、`input`、`trigger`、`label`、`prefix`、`suffix`、`clear`、`arrow`、`spinner`、`stepper`、`track`、`thumb`、`popup`、`listbox`、`option`、`header`、`body`、`footer`、`ports`）编写标准外部 CSS。
     - 嵌套子自定义元素的复合组件必须通过 `exportparts` 向上透传关键子部件（如 `<v-select>` 透传 `<v-popup>` 的 `popup`）。
     - 组合宿主反射布尔状态属性（`[disabled]`、`[readonly]`、`[focused]`、`[active]`、`[checked]`、`[indeterminate]`、`[open]`、`[invalid]`、`[loading]`、`[empty]`、`[filled]`、`[scrubbing]`、`[selected]`）编写状态样式：
       ```css
       v-button::part(base) { border-radius: 999px; }
       v-button[active]::part(base) { transform: scale(0.98); }
       v-input[focused]::part(base),
       v-select[open]::part(trigger) { border-color: var(--ui-color-primary); }
       v-switch[checked]::part(track) { background: var(--ui-color-primary); }
       ```
  3. **Layer 3 — `<slot>` 投射与声明式模板定制**：向命名/默认 `<slot>` 投射业务 DOM（如 `slot="prefix"`、`slot="header"`、`<v-select>` 内的声明式 `<option>`、`<v-tree>` 内置 `<v-tree-item>` 轻 DOM 模板配合 `$tree.registerUpdateItem(fn)`、`<v-graph>` 的 `registerNode` / `registerLine`），投射节点保留在外部业务 CSS 作用域内。
  4. **Layer 4 — `registerStyle` / `registerClassStyle` 样式表注入**：当需要定制 Shadow DOM 内部伪元素或复杂后代规则时，调用 `$el.registerStyle(cssText)`（仅作用于当前实例）或 `ElementClass.registerClassStyle(cssText)`（作用于该类全部已挂载及新建实例）。

### 4.2 HTML Attribute 与 JS Property 双通道传参边界

- **HTML Attribute 通道（仅限标量字符串、数值文本与布尔开关）**：
  - 适用：配置型枚举与布尔标记，如 `variant="solid"`、`color="primary"`、`placeholder="..."`、`disabled`、`readonly`、`clearable`、`scrub`、`placement="bottom-start"`、`selection-mode="multiple"`、`draggable-items`、`type="flow-chart"`、`auto-delete`。
  - **严禁**把复杂数组/对象通过 `JSON.stringify(...)` 塞入 HTML Attribute。
- **JS Property / 实例方法 / `DataManager` 通道（复杂对象、数组与受控表单值）**：
  - **表单与浮层原语**：直接读写宿主 DOM Property —— `$input.value`（`string`）、`$number.value`（`number | null`）、`$checkbox.checked` / `$ checkbox.indeterminate` / `$switch.checked`（`boolean`）、`$select.value`（`string`）、`$select.options = [...]`（或 `$select.setOptions(list)`）、`$popup.open`（`boolean`）、`$popup.anchorElement = el`。
  - **`<v-tree>`**：通过实例方法传入结构化数据 —— `$tree.setTreeData(treeItems)`、`$tree.setFilter(keywordOrPredicate)`、`$tree.setSelectedIds(ids)`、`$tree.scrollToItem(id)`。
  - **`<v-graph>`**：优先调用高层 API `$graph.importGraph(graphInfo)`、`$graph.exportGraph()`、`addNode(node, id?)`、`addLine(line, id?)`、`setNodeDetail(id, details)`、`fitView(padding?)`；或通过 `$graph.data.setProperty('nodes' | 'lines' | 'scale' | 'offset', value)` 写入（若在原地修改引用对象内部字段，须调用 `$el.data.touchProperty(key)` 触发 `onRender` 帧调度）。
  - **React / Vue 框架绑定提示**：在 JSX / 模板中传递 `options` 等数组或监听连字符自定义事件（如 `selection-changed`、`open-changed`、`node-connected`）时，确保复杂数据走 DOM Property 而非字符串 Attribute，自定义事件使用原生 `addEventListener`（或 Vue `@selection-changed` / React 19 Custom Elements 事件绑定）。

### 4.3 自定义事件监听契约（警惕冒泡差异与受控意图模式）

1. **统一读取 `event.detail`**：所有自定义交互事件载荷均挂载在 `CustomEvent.detail` 上（如 `v-input` / `v-number` 的 `input` & `change` 读取 `e.detail.value`；`v-checkbox` / `v-switch` 的 `change` 读取 `e.detail.checked`；`v-select` 的 `change` 读取 `{ value, option }`）。
2. **编程式赋值不误触用户事件**：通过 JS 修改 `$input.value = 'foo'`、`$select.value = 'a'`、`$tree.setSelectedIds([...])` 仅更新视图与状态反射，**不会**向外部误派发用户交互 `change` / `selection-changed` 事件。
3. **`<v-graph>` 宿主直绑原则（`bubbles: false`）**：
   - `<v-graph>` 严格实行双层事件隔离：内部子元素协调事件封闭在 `graph.shadowRoot` 内；全部外部公开事件（`node-added`、`node-removed`、`node-changed`、`node-position-changed`、`node-selected`、`node-unselected`、`node-connected`、`line-added`、`line-removed`、`line-changed`、`line-selected`、`line-unselected`、`selection-changed`、`delete-requested`）**统一由 `<v-graph>` 宿主元素直接派发且默认 `bubbles: false`**。
   - 消费方**必须直接 `$graph.addEventListener(...)` 监听 `<v-graph>` 实例**，不可在外层祖先容器或 `document` 上做事件委托。
4. **受控意图事件（单向数据流）**：
   - `<v-graph>` 的 `node-connected` 仅通知用户完成了连线手势，业务侧需在监听器内校验并显式调用 `$graph.addLine(e.detail.line)` 才会落盘连线。
   - `<v-graph>` 的 `delete-requested`（`cancelable: true`）：未设置 `auto-delete` 属性时由外部业务决定删除逻辑；设置 `auto-delete` 时也可通过 `e.preventDefault()` 拦截默认删除。
   - `<v-tree draggable-items>` 的 `item-drop`（`{ sourceIds, targetId, position: 'before' | 'inside' | 'after' }`）：组件绝不私自篡改外部树数据，由消费方重排数据后重新调用 `$tree.setTreeData(nextTree)`。

### 4.4 幂等注册、按需子路径与 `@itharbors/ui-primitives/pure` 零副作用导入

- **幂等安全保证**：`@itharbors/ui-core` 的 `registerElement(name, Ctor)` 内部先检查 `customElements.get('v-' + name)` 并自动幂等调用 `ensureThemeInjected()`，重复导入同一组件不会抛出 `NotSupportedError`。
- **三种原语导入范式**：
  1. **子路径按需自动注册（业务首选）**：`import '@itharbors/ui-primitives/button';` —— 仅加载并注册 `<v-button>`。
  2. **纯类无副作用导入（100% Tree-shakeable / 二次继承 / 延迟注册）**：
     ```ts
     import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure';
     // 导入期零 customElements.define 副作用；未引用的其他 9 个组件被打包器 100% 物理摇树剔除
     defineButton();
     ```
     `./pure` 同时提供模块化原生 ESM（`bundle/pure.esm.js` -> `bundle/pure/<name>.esm.js`，对 `@itharbors/ui-core` 保持 external 以共享全局唯一的 `BaseElement` 与 `ShadowCache` 单例）与 CJS（`dist/pure.js`）双产物，严禁将其加入 `package.json` 的 `sideEffects` 列表。
  3. **全量注册（原型 / 工作台）**：`import '@itharbors/ui-primitives';`。

### 4.5 本仓组件研发内部纪律

- **生命周期边界**：`constructor()` 必须保持绝对纯净（不触碰宿主 DOM/Attributes）；单次 Shadow DOM 引用缓存与内部事件绑定放 `onInit()`；`window` / `document` 事件与 `ResizeObserver` 放 `onMounted(signal)` 并用 `{ signal }` 或 `this.addDisposer(fn)` 自动清理；批量 DOM 更新收敛至 `onRender(changedProps)`。
- **XSS 安全红线**：渲染任何动态标签文本（如节点标题、树节点 `name`、UML 类图泛型如 `Map<string, Node>`）一律使用 `textContent`，严禁直接写入未转义 `innerHTML`。
- **焦点模型对齐**：新增或修改任何 `<v-*>` 元素前，必须先核对 [`docs/architecture/taxonomy.md`](./docs/architecture/taxonomy.md) 的 4 种焦点模型（例如 `Delegated-Focus` 宿主严禁设置 `tabindex` 以防双重 Tab 停靠；`[disabled]` / `[loading]` 必须设置 `tabindex="-1"` 并硬拦截激活事件）。

---

## 5. 常用命令与 Gzip 体积门禁纪律

### 5.1 开发、构建、测试与预览站命令

```bash
npm install                  # 安装根工作区并链接 element/* 本地子包
npm run build                # 按拓扑序构建全部子包 + Gzip 红线门禁 + 生成 CEM / blueprints.json / llms.txt / JSX .d.ts / CLI data 快照
npm run cem                  # 单独运行基于 TypeScript AST 的 CEM v2.1.0、blueprints.json、llms.txt 与 CLI 快照同步器
npm test                     # 运行 element/*/test/**/*.spec.js 与 test/cem.spec.js 全部 Mocha 单测及契约同步校验
npm run test:browser         # 启动预览服务并在真实无头 Chromium 中执行 E2E、四层样式计算值、键盘无障碍 (a11y) 与 13 套 Blueprints 门禁
npm run ci                   # 完整 CI 流水线（npm install && npm run build && npm test && npm run test:packages && npm run test:browser）
npm start                    # 启动本地设计系统与交互预览站（同 npm run server，默认 http://localhost:4000）
NO_OPEN=1 PORT=4100 npm start # 无头/Agent 环境启动预览站（暴露 /、/llms.txt、/custom-elements.json、/blueprints.json、#/blueprints/* 等）

# Agent-Ready CLI & 本地 stdio MCP Server (@itharbors/ui-cli)
npx itharbors-ui search "tree graph" --json
npx itharbors-ui component v-number --json
npx itharbors-ui blueprint ide-workbench-shell --json
npx itharbors-ui build "带大纲树与属性检查器的节点图工作台" --json
npx itharbors-ui init --dir <targetAppDir> --skin ide
npx itharbors-ui mcp         # 启动本地 stdio MCP JSON-RPC 2.0 服务端（兼容 NDJSON 与 Content-Length 帧）
```

> 预览站（`scripts/server.js`）同时挂载设计系统单页应用（`/` -> `scripts/server/index.html`，含 `#/blueprints` 13 套实时交互蓝图舞台）、机器可读契约（`/llms.txt`、`/custom-elements.json`、`/blueprints.json`）以及各子包静态产物与独立示例路由（`/core/*`、`/primitives/*`、`/themes/*`、`/tree/*`、`/graph/*`），严禁破坏 `element/*/bundle/*` 的输出文件名。

### 5.2 Gzip 体积预算红线（SSOT: `docs/architecture/styling-contract.md`）

所有子包构建脚本在 `npm run build` 阶段自动测量 **不含 `@itharbors/ui-core` 的净体积（`own`，Minified + Gzip level 9）** 并执行门禁拦截（`@itharbors/ui-core` 与 `@itharbors/ui-themes` 自身单独考核）：

| 模块 / 构建产物 | Gzip 预算红线（`own`） | 当前实测 Gzip（`own` / `standalone+core`） |
| :--- | :--- | :--- |
| `@itharbors/ui-core`（`ui-core.esm.js` / 静态 `theme.css`） | **<= 3.50 KB** | `3.49 KB`（静态 `theme.css`: `0.43 KB`） |
| `@itharbors/ui-themes`（`ui-themes.esm.js` / 纯 CSS 皮肤包） | **<= 1.50 KB** | `0.59 KB`（CSS: `modern` `1.06 KB` / `cyber` `0.93 KB` / `ide` `1.27 KB` / `skins` `2.32 KB`） |
| `@itharbors/ui-primitives` 单组件（`text` / `panel` / `divider`） | **<= 0.60 / 0.80 / 0.80 KB** | `0.60 / 0.78 / 0.69 KB`（`+core`: `3.74 ~ 3.88 KB`） |
| `@itharbors/ui-primitives` 单组件（`button` / `input` / `checkbox` / `switch`） | **<= 1.50 / 1.50 / 1.20 / 1.00 KB** | `1.50 / 1.49 / 1.10 / 0.99 KB`（`+core`: `4.06 ~ 4.54 KB`） |
| `@itharbors/ui-primitives` 单组件（`number` / `popup` / `select`） | **<= 2.00 / 2.00 / 2.50 KB** | `2.00 / 1.85 / 2.49 KB`（`+core`: `4.91 ~ 6.90 KB`） |
| `@itharbors/ui-primitives` 全量 10 组件（`ui-primitives.esm.js`） | **<= 10.00 KB** | `8.65 KB`（`+core`: `11.44 KB`） |
| `@itharbors/ui-tree`（`ui-tree.esm.js`） | **<= 7.00 KB** | `6.06 KB`（`+core`: `8.93 KB`） |
| `@itharbors/ui-graph` 核心引擎（`ui-graph.esm.js`） | **<= 16.50 KB** | `15.24 KB`（`+core`: `18.07 KB`） |
| `@itharbors/ui-graph` 主题包（`flow-chart` / `class-diagram`） | **<= 17.50 / 18.00 KB** | `15.67 / 16.42 KB`（`+core`: `18.49 / 19.25 KB`） |

- **体积门禁铁律**：严禁为绕过构建报错而单方面调高 `element/*/scripts/build.js` 中的预算阈值。遇到超限应优先通过复用 `ui-core`、精简模板与样式规则消化体积；若因新增重大架构特性确需调整预算，必须经主控批准并同步修订 [`docs/architecture/styling-contract.md`](./docs/architecture/styling-contract.md)。
