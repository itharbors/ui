# 系统总体架构与工程规范

- **设计状态**：现行
- **归属**：工作区与构建工具链

## 1. 产品定位与设计哲学

`@itharbors/ui` 是一个**轻量、零依赖、骨架优先（Skeleton-first / White-label）的通用 Web Components UI 框架**。

核心设计哲学 —— **“给 UI 的框，把视觉样式权交给上层”**：
1. **结构与行为内聚，视觉皮肤解耦**：框架组件专注于封装最难复用的 **DOM 语义结构、交互状态机、键盘与焦点无障碍、浮层视口避障定位、以及大规模数据虚拟化**；默认仅附带零侵略性的**极简线框基态（Wireframe Baseline）**，上层业务可通过标准 `::part()`、宿主状态属性、CSS 变量或 `registerStyle()` 自由塑造任意设计语言。
2. **零外部运行时依赖**：100% 基于浏览器原生 Custom Elements v1、Shadow DOM、`adoptedStyleSheets` 与 TypeScript 构建，可在原生 HTML、React、Vue、Svelte、Electron 或 IDE Webview 中无缝运行。
3. **极致包体控制（Pay-for-what-you-use）**：采用**“基础原语合包 + 子路径按需直引（Tree-shakeable） + 重型组件独立分包”**的分层包架构，严控每个组件的字节开销。

---

## 2. 仓库分层与分包拓扑（方案 A：分层组包 + 按需子路径 + 可插拔纯 CSS 主题包 + 零依赖 Agent CLI/MCP）

为平衡通用组件的工程维护成本、视觉皮肤解耦、业务侧极致包体积诉求与 AI Coding Agent 开箱消费体验，仓库采用六子包拓扑：

```mermaid
flowchart TD
    Root["@itharbors/ui (根工作区编排 + CEM/blueprints.json/llms.txt/JSX 生成器)"]
    Core["@itharbors/ui-core (element/core: 微内核底座 <= 3.5KB gzip + theme.css)"]
    Primitives["@itharbors/ui-primitives (element/primitives: 通用 UI 骨架集，支持子路径与 ./pure)"]
    Themes["@itharbors/ui-themes (element/themes: 零依赖纯 CSS @layer 主题包 modern/cyber/ide)"]
    Tree["@itharbors/ui-tree (element/tree: 虚拟滚动树独立重组件)"]
    Graph["@itharbors/ui-graph (element/graph: 三层混合节点画布独立重组件)"]
    Cli["@itharbors/ui-cli (element/cli: 零依赖 itharbors-ui CLI + stdio MCP Server)"]

    Root --> Core
    Root --> Primitives
    Root --> Themes
    Root --> Tree
    Root --> Graph
    Root -->|"同步写入 data/ 契约快照"| Cli
    Primitives -->|"共享底座 / 零冗余按需打包"| Core
    Tree --> Core
    Graph --> Core
    Themes -.->|"纯外部 --ui-* + ::part() 无侵入换肤"| Primitives
    Themes -.->|"纯外部 --ui-* + ::part() 无侵入换肤"| Tree
    Themes -.->|"纯外部 --ui-* + ::part() 无侵入换肤"| Graph
```

| 子包目录 | npm 包名 | 包组织与按需加载策略 | 核心覆盖范围 |
| :--- | :--- | :--- | :--- |
| `element/core` | `@itharbors/ui-core` | 微内核单入口 + `./theme.css` 静态令牌 | `BaseElement`、`ShadowCache`、`DataManager`、`registerStyle`、状态反射、全局主题令牌与防 SSR FOUC 静态 CSS |
| `element/primitives` | `@itharbors/ui-primitives` | **合包管理 + 子路径独立导出**（如 `@itharbors/ui-primitives/button`）+ `./pure` 纯类 + `./jsx` 类型 + [五个独立 ESM 行为](../components/primitives.md#独立行为模块) | 排版/容器（`text`, `panel`, `divider`）、表单原子（`button`, `input`, `number`, `checkbox`, `switch`, `select`）、浮层定位（`popup`） |
| `element/themes` | `@itharbors/ui-themes` | **纯 CSS `@layer` 独立导出**（`./ide.css`、`./modern.css`、`./cyber.css`、`./skins.css`、`./layout.css`）+ 轻量 `setSkin` ESM 辅助 | 零运行时依赖、零 Shadow DOM hack 的可插拔皮肤包，支持单主题直引即生效或 `data-ui-skin` 动态切换 |
| `element/tree` | `@itharbors/ui-tree` | 独立重型组件包 + `./jsx` 类型 | `<v-tree>` / `<v-tree-item>` 十万级虚拟滚动树与大纲视图 |
| `element/graph` | `@itharbors/ui-graph` | 独立重型组件包 + `./jsx` 类型与[预设子路径](../components/graph.md#按需加载预设) | `<v-graph>` / `<v-graph-node>` / `<v-graph-node-param>` 节点图/流程图画布引擎 |
| `element/cli` | `@itharbors/ui-cli` | [Node CLI 与本地 stdio MCP](../tooling/cli-mcp.md) + 自包含 `data/` 契约快照 | 跨组件/令牌/皮肤/蓝图双语检索（`search`）、组件契约查询（`component`）、自然语言组合套件生成（`build`）、`AGENTS.md` 受管护栏幂等注入（`init`）与 MCP JSON-RPC 2.0 服务端（`mcp`） |

> - 关于节点分类、元素 6 大分类、焦点/键盘行为矩阵及官方展示站规范，请参见 **[节点分类、元素分类与交互行为规范](./taxonomy.md)**。
> - 关于样式定制通道与包体积红线预算的详细约束，请参见 **[开放样式定制契约与包体控制规范](./styling-contract.md)**。

---

## 3. 全局约定

### 3.1 自定义元素命名
所有 Custom Elements 统一使用 **`v-` 前缀**（如 `<v-text>`、`<v-panel>`、`<v-button>`、`<v-tree>`、`<v-graph>`），由 `@itharbors/ui-core` 的 `registerElement(name, Constructor)` 幂等注册。

### 3.2 子包标准目录结构

以下为常见目录，具体发布范围和子路径以各包 `package.json` 的 `files`、`exports` 为准。CLI 使用 `bin/`、`dist/`、`data/`。原语另发布 `behaviors/`。

```text
element/<pkg>/
├── source/          # TypeScript 源码（primitives 下按组件划分子目录或单文件模块）
├── example/         # 独立可运行的 HTML + ESM 交互示例（供本地预览服务挂载）
├── test/            # Mocha 单元测试（*.spec.js，针对编译后 dist 产物测试）
├── scripts/         # 子包级编译（build.js）与监听开发脚本（dev.js）
├── dist/            # 模块化 CJS 编译输出与 .d.ts 类型声明（git 忽略）
├── bundle/          # esbuild 打包生成的浏览器直引 ESM 产物（git 忽略）
├── package.json     # 含精细 exports 子路径与 sideEffects 声明
└── tsconfig.json    # 子包 TypeScript 编译配置
```

---

## 4. 构建、契约生成、预览与多层测试管线

1. **Workspace 拓扑构建与 AST 契约同源生成（`npm run build` -> `scripts/build.js` + `scripts/cem.js`）**
   - 基于根仓库 `npm workspaces` 本地链接各子包依赖（`element/*`），按依赖拓扑顺序（`cli`、`core`、`graph`、`primitives`、`themes`、`tree`）执行编译、内联模板压缩与 Gzip 预算门禁校验。
   - 拓扑构建末尾自动调用 `scripts/cem.js`（直接复用根 `typescript` Compiler API 与 `scripts/blueprints-source.js`，零第三方 AST 分析包），从全仓源码与实测构建产物同源生成：
     - **Custom Elements Manifest v2.1.0**：`element/{primitives,tree,graph}/custom-elements.json` 及根聚合 `custom-elements.json`（覆盖全部 15 个 `<v-*>` 自定义元素与 30 个 `--ui-*` 令牌）；
     - **组合蓝图契约 `blueprints.json`**：5 套编辑器示例和 8 套与原生 HTML 配合的 Composition 样板（`ide-workbench-shell`、`property-inspector`、`tree-graph-sync`、`floating-command-toolbar`、`schema-flow-builder`、`status-feedback`、`segmented-filter`、`textarea-field`、`popup-controls`、`split-layout`、`confirm-copy`、`toggle-toolbar`、`tab-panels`）；
     - **AI 契约速查 `llms.txt`**：置于仓库根目录，聚合全部 15 个元素、30 个设计令牌、护栏规则与 13 套领域蓝图索引；
     - **CLI 自包含契约快照 `element/cli/data/`**：自动将最新 `custom-elements.json`、`blueprints.json` 与 `llms.txt` 字节级同步写入 `element/cli/data/`，保障 `@itharbors/ui-cli` 独立发布安装后零外部路径依赖（同时运行时优先感知目标业务项目 `node_modules/@itharbors/ui-*` 本地版本的 `custom-elements.json`）；
     - **TypeScript & React 19 JSX 类型声明**：`element/{primitives,tree,graph}/custom-elements-jsx.d.ts` 及根 `custom-elements-jsx.d.ts`（扩展 `HTMLElementTagNameMap`、`JSX.IntrinsicElements` 与 `React.JSX.IntrinsicElements`）；
     - **预览站同源数据模块**：`scripts/server/public/cem-data.js` 提供元素元数据、体积和蓝图，并转译 [CLI 拼装器](../../element/cli/source/assemble.ts)供[预览站](../tooling/preview.md)复用。
2. **交互预览工作台（`npm run server` -> `scripts/server.js`）**
   - 启动本地 Express 静态服务（默认端口 `4000`），挂载设计系统工作台（`/`，含 `#/blueprints` 实时可交互蓝图舞台）、机器可读契约端点（`/llms.txt`、`/custom-elements.json`、`/blueprints.json`、`/<pkg>/custom-elements.json`）及各子包 bundle/example 路由。
3. **自动化测试与 CI 门禁**
   - [CI](../../.github/workflows/ci.yaml) 在 Node 22、24 上先运行 `npm run check:docs` 和文档回归测试，再执行 `npm run ci`（安装、构建、单测、离线安装验证、Chromium）。
   - **Mocha 单元与契约同步测试（`npm test` -> `scripts/test.js`）**：运行 `element/*/test/**/*.spec.js`（含 `@itharbors/ui-cli` 全子命令、`init` 幂等标记块更新与真实 `stdio` MCP 子进程握手测试）与 `test/cem.spec.js`，校验组件逻辑、SSR 导入安全、CEM/Blueprints/CLI 快照 100% 同步及严格 TSX 类型编译。
   - **离线安装与导出（`npm run test:packages`）**：对六个包执行本地打包和离线安装，核对入口、预设与蓝图资产。其他浏览器与下游复测见[验证指南](../guides/verification.md)。
   - **真实浏览器渲染与无障碍门禁（`npm run test:browser` -> `scripts/test-browser.js` + `test/browser.e2e.js`）**：基于 `playwright-core` 驱动无头 Chromium，实测 Shadow DOM 四层样式与 `@itharbors/ui-themes` `getComputedStyle`、硬件 `Tab` 单次焦点停靠、Top Layer `showPopover()` 层级逃逸、`<v-tree>` 十万节点虚拟滚动池、`<v-graph>` 三层渲染及 `bubbles: false` 隔离，以及13 套 `#/blueprints/<id>` 的交互、皮肤切换、密度与重复实例拼装，以及 React 和移动视口模拟。
