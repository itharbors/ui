# 系统总体架构与工程规范

## 1. 产品定位与设计哲学

`@itharbors/ui` 是一个**轻量、零依赖、骨架优先（Skeleton-first / White-label）的通用 Web Components UI 框架**。

核心设计哲学 —— **“给 UI 的框，把视觉样式权交给上层”**：
1. **结构与行为内聚，视觉皮肤解耦**：框架组件专注于封装最难复用的 **DOM 语义结构、交互状态机、键盘与焦点无障碍、浮层视口避障定位、以及大规模数据虚拟化**；默认仅附带零侵略性的**极简线框基态（Wireframe Baseline）**，上层业务可通过标准 `::part()`、宿主状态属性、CSS 变量或 `registerStyle()` 自由塑造任意设计语言。
2. **零外部运行时依赖**：100% 基于浏览器原生 Custom Elements v1、Shadow DOM、`adoptedStyleSheets` 与 TypeScript 构建，可在原生 HTML、React、Vue、Svelte、Electron 或 IDE Webview 中无缝运行。
3. **极致包体控制（Pay-for-what-you-use）**：采用**“基础原语合包 + 子路径按需直引（Tree-shakeable） + 重型组件独立分包”**的分层包架构，严控每个组件的字节开销。

---

## 2. 仓库分层与分包拓扑（方案 A：分层组包 + 按需子路径）

为平衡 20+ 通用组件的工程维护成本与业务侧极致包体积诉求，仓库采用四层子包拓扑：

```mermaid
flowchart TD
    Root["@itharbors/ui (根工作区编排)"]
    Core["@itharbors/ui-core (element/core: 微内核底座 <= 3.5KB gzip)"]
    Primitives["@itharbors/ui-primitives (element/primitives: 通用 UI 骨架集，支持子路径按需直引)"]
    Tree["@itharbors/ui-tree (element/tree: 虚拟滚动树独立重组件)"]
    Graph["@itharbors/ui-graph (element/graph: 三层混合节点画布独立重组件)"]

    Root --> Core
    Root --> Primitives
    Root --> Tree
    Root --> Graph
    Primitives -->|"共享底座 / 零冗余按需打包"| Core
    Tree --> Core
    Graph --> Core
```

| 子包目录 | npm 包名 | 包组织与按需加载策略 | 核心覆盖范围 |
| :--- | :--- | :--- | :--- |
| `element/core` | `@itharbors/ui-core` | 微内核单入口 | `BaseElement`、`ShadowCache`、`DataManager`、`registerStyle`、状态反射、全局主题令牌 |
| `element/primitives` | `@itharbors/ui-primitives` | **合包管理 + 子路径独立导出**（如 `@itharbors/ui-primitives/button`）+ 独立 ESM 小 bundle | 排版/容器（`text`, `panel`, `divider`）、表单原子（`button`, `input`, `number`, `checkbox`, `switch`, `select` 等）、浮层定位（`popup`, `dialog`, `menu`, `tabs` 等） |
| `element/tree` | `@itharbors/ui-tree` | 独立重型组件包 | `<v-tree>` / `<v-tree-item>` 十万级虚拟滚动树与大纲视图 |
| `element/graph` | `@itharbors/ui-graph` | 独立重型组件包 | `<v-graph>` 节点图/流程图画布引擎 |

> - 关于节点分类、元素 6 大分类、焦点/键盘行为矩阵及官方展示站规范，请参见 **[节点分类、元素分类与交互行为规范](./taxonomy.md)**。
> - 关于样式定制通道与包体积红线预算的详细约束，请参见 **[开放样式定制契约与包体控制规范](./styling-contract.md)**。

---

## 3. 全局约定

### 3.1 自定义元素命名
所有 Custom Elements 统一使用 **`v-` 前缀**（如 `<v-text>`、`<v-panel>`、`<v-button>`、`<v-tree>`、`<v-graph>`），由 `@itharbors/ui-core` 的 `registerElement(name, Constructor)` 幂等注册。

### 3.2 子包标准目录结构

```text
element/<pkg>/
├── source/          # TypeScript 源码（primitives 下按组件划分子目录或单文件模块）
├── example/         # 独立可运行的 HTML + ESM 交互示例（供本地预览服务挂载）
├── test/            # Mocha 单元测试（*.spec.js，针对编译后 dist 产物测试）
├── scripts/         # 子包级编译（build.js）与监听开发脚本（dev.js）
├── dist/            # 模块化 ESM/CJS 编译输出与 .d.ts 类型声明（git 忽略）
├── bundle/          # esbuild 打包生成的浏览器直引 ESM 产物（git 忽略）
├── package.json     # 含精细 exports 子路径与 sideEffects 声明
└── tsconfig.json    # 子包 TypeScript 编译配置
```

---

## 4. 构建、预览与测试管线

1. **Workspace 拓扑构建（`npm run build` -> `scripts/build.js`）**
   - 基于根仓库 `npm workspaces` 本地链接各子包依赖（`element/*`），按依赖拓扑顺序（先 `core`，后 `primitives`、`tree`、`graph`）执行构建并严格校验退出码。
   - 构建结束时输出或校验各 `bundle/*.esm.js` 产物体积，防止引入意外体积膨胀。
2. **交互预览工作台（`npm run server` -> `scripts/server.js`）**
   - 启动本地 Express 静态服务（默认端口 `4000`），自动扫描 `element/*/example/*.html` 生成组件总览与演示导航。
3. **单元测试管线（`npm test` -> `scripts/test.js`）**
   - 自动发现并运行 `element/*/test/**/*.spec.js` 中的全部 Mocha 测试套件。
