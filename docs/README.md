# `@itharbors/ui` 设计文档库（Single Source of Truth）

> **唯一设计源声明（SSOT）**  
> 本 `docs/` 目录是 `@itharbors/ui` 仓库**唯一的架构与组件设计事实源（Single Source of Truth）**。  
> 任何模块职责边界、数据结构、生命周期、渲染管线、事件契约与架构演进方案均以本目录为准；子包目录（`element/*`）内**不再维护独立的设计文档或 `design/` 目录**，仅保留轻量的包说明入口并链接回此处。

---

## 目录导航

### 1. 总体架构与工程规范 (`architecture/`)
- [元素准入与组合复用](./architecture/composition.md)
- **[系统总体架构与工程规范](./architecture/overview.md)**  
  “给 UI 的框”通用骨架型 UI 框架定位、六子包拓扑（`core` / `primitives` / `themes` / `tree` / `graph` / `cli`）、TypeScript AST 机器可读契约（CEM v2.1.0 & `blueprints.json` & `llms.txt` & JSX 类型）、零依赖 CLI 与本地 `stdio` MCP Server、构建与真机 E2E 测试管线。
- **[节点分类、元素分类与交互行为规范](./architecture/taxonomy.md)**  
  DOM 渲染节点与画布拓扑节点双维分类、6 大元素正交分类、4 种标准焦点策略与各分类交互/键盘/ARIA 表现矩阵、以及官方 UI 框架展示页规范。
- **[开放样式定制契约与包体控制规范](./architecture/styling-contract.md)**  
  极简线框基态、标准 `::part()` 解剖与宿主状态属性反射、`@itharbors/ui-core/theme.css` 静态零 FOUC 令牌、`@itharbors/ui-themes` 可插拔纯 CSS `@layer` 主题包、`registerStyle()` 注入机制，以及子路径按需加载、`sideEffects` 摇树与 Gzip 体积红线预算。
- **[本地预览与文档测试站设计规范](./architecture/preview-site.md)**  
  “瑞士极简建筑蓝图”整体视觉风格、左侧全元素独立路由与 `BLUEPRINTS` 领域样板导航、简单元素 Playground 专页、复杂引擎（Graph/Tree）多场景工作台专页及 11 套实时可交互组合蓝图舞台规范。

### 2. 组件详细设计规范 (`components/`)
- **[`@itharbors/ui-core` 底座设计](./components/core.md)**  
  `BaseElement` 生命周期、`ShadowCache`、`registerStyle` / `reflectState`、`DataManager` 双通道与帧合并调度、全局明暗双主题令牌。
- **[`@itharbors/ui-primitives` 通用 UI 骨架组件规范（Batch 1）](./components/primitives.md)**  
  首批 10 个核心通用原语（`<v-text>`、`<v-panel>`、`<v-divider>`、`<v-button>`、`<v-input>`、`<v-number>`、`<v-checkbox>`、`<v-switch>`、`<v-popup>`、`<v-select>`）的子路径导出、解剖结构与交互契约。
- **[`@itharbors/ui-tree` 树形视图设计](./components/tree.md)**  
  `<v-tree>` 与 `<v-tree-item>` 架构、树转平铺算法（`convertTreeToList`）、固定 DOM 池虚拟滚动与 100 万像素滚动高度归一化机制、自定义节点渲染契约。
- **[`@itharbors/ui-graph` 节点图核心架构](./components/graph.md)**  
  `<v-graph>` 三层混合渲染管线（Canvas 网格 + SVG 连线 + Shadow DOM 节点）、二级通配符类型注册表（`manager`）、坐标系变换与连接点几何算法（`ParamConnectData`）。
- **[`@itharbors/ui-graph` 数据模型与事件协议](./components/graph-events.md)**  
  图/节点/端口/连线的数据接口定义，以及 ShadowRoot 内部交互事件与外部公开通知事件的完整契约（收编自原 `element/graph/design/event.md`）。

### 3. 演进规划与竞品对标 (`roadmap/`)
- **[竞品对标、技术债清单与演进路线图](./roadmap/evolution.md)**  
  同类 Web Components / 节点图引擎横向对比、源码级已知局限与 P0 / P1 / P2 阶段演进方案。

---

## 设计文档维护准则

1. **单一事实源原则**：严禁在子包 `README`、注释或外部临时文件中复制粘贴设计图表与协议表格；其它位置只需通过相对链接引用 `docs/` 对应章节。
2. **设计先行（Design-First）**：
   - `architecture/` 与 `components/` 定义各模块**权威的目标设计契约**（每篇文档顶部标注设计状态，如“已定稿”或“现状基线”），实施侧严格依据本目录对齐代码与测试。
   - 跨模块的远期规划、竞品对标与待讨论议题归档在 `roadmap/` 中；一旦某模块设计讨论定稿，立即更新至 `components/` 对应规范文档。
3. **代码与设计同步**：涉及公共标签属性、方法签名、`CustomEvent` 事件名或核心渲染流程的 PR，必须在同一提交或 PR 中更新 `docs/` 下的对应文档。
