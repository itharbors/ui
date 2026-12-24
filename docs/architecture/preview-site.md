# 本地预览与文档测试站设计规范（Preview & Documentation Site Spec）

- **设计状态**：已定稿并已落地实施
- **服务入口**：`npm run server`（`scripts/server.js`，默认 `http://localhost:4000/`）
- **视觉参考图（SSOT Reference Mockups —— 实施前必须对照检视）**：
  - 简单元素专页参考图（`Button <v-button>`）：[`docs/assets/preview-site-simple-element.jpg`](../assets/preview-site-simple-element.jpg)
  - 复杂引擎工作台专页参考图（`Graph <v-graph>`）：[`docs/assets/preview-site-complex-graph.jpg`](../assets/preview-site-complex-graph.jpg)

![简单元素专页视觉参考图](../assets/preview-site-simple-element.jpg)

![复杂引擎工作台专页视觉参考图](../assets/preview-site-complex-graph.jpg)

---

## 1. 设计目标与标杆对齐

参考 **Shadcn/ui、Radix Primitives、Shoelace 与 Vercel Geist Docs** 的现代组件库文档站范式，本地预览测试站必须摒弃“所有组件堆叠在单一超长页面”的大杂烩形式，确立以下三大核心体验标准：

1. **全元素独立列表 + 一元素一专页（One Element, One Dedicated Route）**：左侧边栏按 6 大分类完整列出所有已注册 `<v-*>` 元素；点击任一元素切换至该元素专属页面，互不干扰。
2. **两档差异化专页模板**：
   - **简单元素专页（Simple Playground Page）**：如 `<v-button>`、`<v-input>`、`<v-select>` 等，采用居中限宽阅读流，追求**一屏清爽、直改属性、立看事件与代码**。
   - **复杂引擎工作台专页（Rich Studio Workbench Page）**：如 `<v-graph>`、`<v-tree>`，采用全宽工作台布局，提供**多业务场景预设 Tab、画布专属操作工具条、性能压测开关与实时检查器**。
3. **自举验证（Dogfooding）与实时换肤检验**：测试站自身的控件（搜索框、属性开关、下拉选择、数值输入）优先使用 `@itharbors/ui-primitives` 构建；顶部全局主题/皮肤切换器跨所有元素专页持久生效，随时检验组件是否严格遵守“只给框、不锁死皮肤”的契约。

---

## 2. 整体视觉设计风格（Swiss Blueprint / 瑞士极简蓝图风）

为了不抢夺被测组件（尤其是极简线框基态组件）的视觉焦点，站点外壳采用**零重阴影、1px 发丝分割线、高对比中性黑白灰**的“瑞士极简建筑蓝图风格”：

### 2.1 色彩规范（Site Shell Palette）

| 角色 | Light 模式（默认） | Dark 模式（`[data-ui-theme="dark"]`） | 用途说明 |
| :--- | :--- | :--- | :--- |
| **站点底色** (`--doc-bg`) | `#FAFAFA` | `#09090B` | 页面底层背景与代码块底色 |
| **面板表面** (`--doc-surface`) | `#FFFFFF` | `#121215` | 顶栏、左侧边栏、卡片与右侧属性控制器表面 |
| **预览舞台底纹** (`--doc-stage-bg`) | `#FAFAFA` + `16px` 点阵 `#E4E4E7` | `#141417` + `16px` 点阵 `#27272A` | 仅用于组件 Live Playground 舞台区，清晰衬托透明浮层与组件边界 |
| **发丝分割线** (`--doc-border`) | `#E4E4E7`（`1px solid`） | `#27272A`（`1px solid`） | 全局结构分栏线、卡片边框与表格横线（**禁止使用弥散大阴影**） |
| **主文本/激活墨色** (`--doc-ink`) | `#09090B` | `#FAFAFA` | 页面大标题、激活导航项文字 |
| **次级正文** (`--doc-text-2`) | `#52525B` | `#A1A1AA` | 元素说明段落、表格常规内容 |
| **弱化元信息** (`--doc-text-3`) | `#71717A` | `#71717A` | 侧边栏分组小标题、右侧标签代码、时间戳 |
| **导航激活底色** (`--doc-nav-active`) | `#F4F4F5`（配左侧 `2px` `#18181B` 竖条） | `#27272A`（配左侧 `2px` `#FAFAFA` 竖条） | 左侧边栏当前选中元素高亮态 |
| **焦点/交互强调色** (`--doc-accent`) | `#1677FF` | `#3B82F6` | 仅用于焦点环追踪提示、选中节点轮廓等精准指示 |

### 2.2 字体与排版层级
- **界面无衬线字体**：`Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif`
- **代码与元数据等宽字体**：`"JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, monospace`（所有 `<v-*>` 标签名、属性名、事件名、体积徽标、`::part` 名称强制使用等宽字体）
- **圆角与线条克制原则**：所有文档外壳卡片统一 `border-radius: 8px`、内部小徽标 `border-radius: 4px`，全局使用 `1px solid var(--doc-border)` 划分空间，保持清爽利落的工程质感。

---

## 3. 全局应用外壳（App Shell）与路由架构

```text
+---------------------------------------------------------------------------------------+
| Header (52px): @itharbors/ui v0.1  |  [🔍 过滤元素...]  | [Light|Dark] [皮肤预设] [↗] |
+-----------------------+---------------------------------------------------------------+
| Left Sidebar (248px)  | Main Viewport (独立纵向滚动，切换路由瞬间渲染无白屏)          |
|                       |                                                               |
| FOUNDATIONS           |  -> 路由 #/overview         : 框架总览、节点与元素分类矩阵    |
|  Overview & Taxonomy  |  -> 路由 #/styling          : 四层开放样式契约与令牌对照表    |
|  Styling & Tokens     |  -> 路由 #/blueprints       : 13 套通用与编辑器组合蓝图总览     |
| BLUEPRINTS            |  -> 路由 #/blueprints/<id>  : 实时可交互 Live Blueprint 舞台  |
|  All Blueprints       |  -> 路由 #/elements/<name>  : 各元素独立专页                  |
|  IDE Workbench        |                                                               |
|  Property Inspector   |     - 简单元素采用 [模板 A: 限宽 1080px 清爽 Playground 页]   |
|  Tree ↔ Graph Sync    |     - 复杂引擎采用 [模板 B: 全宽多场景 Studio 工作台页]       |
|  Command Toolbar      |     - 领域蓝图采用 [模板 C: 真实挂载 Live Stage + 护栏与代码] |
|  Schema Flow Builder  |                                                               |
| LAYOUT                |                                                               |
|  Panel        v-panel |                                                               |
|  Divider    v-divider |                                                               |
| ACTION                |                                                               |
|  Button      v-button |                                                               |
| FORMS                 |                                                               |
|  Input        v-input |                                                               |
|  Number      v-number |                                                               |
|  Checkbox  v-checkbox |                                                               |
|  Switch      v-switch |                                                               |
|  Select      v-select |                                                               |
| OVERLAYS              |                                                               |
|  Popup        v-popup |                                                               |
| ENGINES               |                                                               |
|  Tree          v-tree |                                                               |
|  Graph        v-graph |                                                               |
+-----------------------+---------------------------------------------------------------+
```

### 3.1 顶部全局栏（Top Header — 固定高度 `52px`）
1. **品牌区（宽 `248px`，与侧边栏右边框对齐）**：`@itharbors/ui` + 版本号胶囊。
2. **搜索过滤框**：实时过滤左侧导航列表（支持按英文名如 `button`、中文名或标签 `v-button` 检索）。
3. **全局环境开关组（跨所有元素页保持状态）**：
   - **明暗切换**：`Light` / `Dark`（同步 `data-ui-theme`）。
   - **上层皮肤预设切换（Skin Verifier —— 直接消费 `@itharbors/ui-themes/skins.css`）**：`Wireframe (默认极简框)` / `Modern` / `Cyber` / `IDE (高密度编辑器工作台)` —— 通过 `@itharbors/ui-themes` 的 `setSkin()` 切换 `<html data-ui-skin="wireframe|modern|cyber|ide">`，不再在 `shell.css` 中手写重复皮肤片段，现场验证全站 15 个元素在四层开放契约下的无侵入换肤表现。
   - **独立纯净窗口按钮（`↗ Standalone`）**：支持携带 `?standalone=1` 参数打开当前元素纯净舞台（隐藏顶栏与侧边栏，便于性能分析与截图）。

### 3.2 左侧全元素分类导航与 CEM 同源驱动（Left Sidebar — 固定宽度 `248px`）
- 独立纵向滚动（`height: calc(100vh - 52px)`，`overflow-y: auto`）。
- 严格按 [`taxonomy.md`](./taxonomy.md) 的 **2 篇指南 + `BLUEPRINTS` 领域组合蓝图分组 + 6 大元素分类** 组织，每行高度 `32px`，左侧显示组件或蓝图名，右侧以弱化等宽小字右对齐显示标签名或特征徽标。
- **CEM & Blueprints 构建期同源驱动（零手写漂移）**：`npm run build` 通过 `scripts/cem.js`（TypeScript AST + `scripts/blueprints-source.js` + 实测包体积）自动生成 `scripts/server/public/cem-data.js`，`registry.js` 与 `blueprints-page.js` 直接由 `cem-data.js` 派生各元素专页的实测 Gzip 徽标、导入路径、`observedAttributes`、`::part()` / `exportparts` / `<slot>`、`CustomEvent` 速查表及 13 套领域组合蓝图；同时 `scripts/server.js` 静态暴露 `/llms.txt`、`/custom-elements.json` 与 `/blueprints.json` 供外部工具与 AI Agent 消费。

---

## 4. 两档元素专页模板规范

### 4.1 模板 A：简单元素专页（Simple Element Page）
- **适用范围**：`Text`、`Panel`、`Divider`、`Button`、`Input`、`Number`、`Checkbox`、`Switch`、`Popup`、`Select`（以及后续基础原子/表单组件）。
- **容器布局**：居中容器 `max-width: 1080px`，内边距 `32px 48px`。
- **固定四段式结构（严禁堆砌冗长废话）**：
  1. **页头摘要区（Page Header）**：
     - 标题行：`组件名`（`24px bold`）+ `<v-tag>` 等宽标签名 + 右侧紧凑元数据徽标（**分类**、**焦点模型徽标**如 `Host-Focusable` / `Non-Focusable` / `Delegated-Focus`、**实测 Gzip 体积**）。
     - 一句话说明：简明阐述该元素封装了什么结构骨架与核心交互难点。
     - 单行导入复制条：`import '@itharbors/ui-primitives/<name>';`（附一键复制按钮）。
  2. **分栏交互沙盒卡片（Split Playground Card — 核心区）**：
     - 外框 `1px solid var(--doc-border)`，分为左右两栏：
     - **左栏（70% 宽，点阵背景舞台，`min-height: 220px`）**：
       - 上部居中渲染被测元素实例（可直接在上面点击、输入、按 `Tab` / `Space` / 方向键实测焦点环与键盘行为）。
       - 底部内嵌切换条：`[ Preview | HTML Code ]`（动态生成与右侧当前属性开关完全对应的 HTML 代码片段）+ **精简实时事件控制台（Event Log，显示最近 5 条触发的 `CustomEvent` 名称与 `detail` JSON，配清空按钮）**。
     - **右栏（`260px` 宽，属性实时拨杆 Props Inspector）**：
       - 列出该元素最核心的 3~6 个属性开关（布尔项用 `<v-switch>`，枚举项用 `<v-select>`，文本/数值用 `<v-input>` / `<v-number>`），拨动立即同步修改左侧被测实例。
  3. **典型变体与组合卡片（Common Variants — 2~3 个网格小卡片）**：
     - 仅展示主沙盒不方便表达的关键特性（如 `<v-input>` 的前后缀 `<slot>`、`<v-number>` 的前缀拖拽微调 `scrub`、`<v-popup>` 在滚动容器边缘自动 `flip` 翻转演示）。
  4. **解剖与契约速查表（Anatomy & API Tables）**：
     - 清晰分表展示：`Attributes & Properties`、`CSS ::part() & Slots`、`Reflected States & Events`。

### 4.2 模板 B：复杂引擎工作台专页（Complex Engine Workbench Page）
- **适用范围**：`Graph (<v-graph>)`、`Tree (<v-tree>)`（以及未来的虚拟表格 `<v-table>`）。
- **容器布局**：全宽自适应工作台布局（`padding: 20px 28px`，充分利用大屏横向与纵向空间）。
- **专属结构**：
  1. **紧凑页头 + 多场景切换标签栏（Scenario Tabs）**：
     - **`Graph (<v-graph>)` 专页必须内置 5 个场景预设 Tab**（彻底整合原散落的 demo 页并提供压测能力）：
       1. `通用骨架节点 (Wireframe Nodes)`：使用内置 `('*', 'node')` 与 `('*', 'text')` 骨架节点，支持现场增删节点、拖拽/点击双模式连线。
       2. `流程图主题 (Flow Chart)`：展示 `type="flow-chart"` 无端口射线交点连线与流程图交互。
       3. `UML 类图主题 (Class Diagram)`：展示 `type="class-diagram"` 多栏类结构节点与继承/关联关系线。
       4. `端口类型校验 (Port Filter)`：展示自定义多方向 `<v-graph-node-param>` 与 `lineFilter` 类型兼容拦截。
       5. `千节点性能压测 (1k Stress Test)`：支持一键生成 `100 / 500 / 1,000` 节点拓扑，直观验证光标中心缩放、平移与邻接边增量拖拽跟手度。
     - **`Tree (<v-tree>)` 专页必须内置 3 个场景预设 Tab**：
       1. `交互大纲树 (Hierarchy & DnD)`：支持切换 `single / multiple / none` 选中模式、实时关键字 `setFilter` 搜索过滤、开关 `draggable-items` 受控拖拽重排及 `↑/↓/←/→` 键盘漫游。
       2. `十万节点虚拟滚动压测 (100k Virtual Scroll)`：一键切换 `1,000 / 10,000 / 100,000` 节点，实时在状态栏展示“总数据节点数 vs 实际挂载 DOM `<v-tree-item>` 数”，直观呈现 DOM 池恒定复用与百万像素压缩能力。
       3. `自定义行模板 (Custom Slot Template)`：展示带文件类型图标与快捷操作按钮的声明式 `<v-tree-item>` 模板克隆。
  2. **主工作台框体（Studio Frame，`height: clamp(480px, 65vh, 680px)`）**：
     - **顶部专属操作工具条（Toolbar，`40px` 高）**：
       - `Graph` 工具条：`+ 新增节点`、`+ 新增文本`、默认连线类型选择（`orthogonal` / `curve` / `straight`）、`snapToGrid` 网格吸附开关、`auto-delete` 开关、`fitView()` 居中按钮、**`Export / Import JSON` 实时序列化抽屉/弹窗**。
       - `Tree` 工具条：过滤输入框、选中模式下拉、全部展开/折叠、滚动定位到指定 ID、`draggable-items` 开关。
     - **中央主画布 / 树视图舞台（`flex: 1`）**。
     - **右侧实时检查器与事件流面板（Inspector & Event Stream，宽 `280px`）**：
       - 上半区显示当前选中节点/连线/树节点的实时属性（在 `Graph` 通用场景下可直接修改选中节点的标题与坐标双向联动）；
       - 下半区实时滚动输出触发的领域事件流（如 `node-position-changed`、`node-connected`、`selection-changed`、`item-drop`）。
  3. **下方折叠/精简 API 与架构速查表**：包含公共方法、配置项、内置类型注册表与事件契约。

### 4.3 模板 C：IDE / 可视化编辑器领域组合蓝图专页（Domain Blueprints Showcase）
- **适用范围**：`#/blueprints`（总览卡片墙）与 `#/blueprints/<id>`（13 套组合蓝图专页）：
  1. `ide-workbench-shell`：三栏 Web IDE 工作台（左侧 `<v-tree>` 资源大纲 + 中央 `<v-graph>` 节点画布与工具栏 + 右侧 `<v-panel>` 属性面板选中与调参实时联动）。
  2. `property-inspector`：高精度属性检查器面板（`<v-panel>` + `<v-divider>` 分组、`<v-number scrub>` 前缀横向拖拽微调、`<v-input clearable>` 标识符 `[invalid]` 校验反馈、`<v-select>` 与 `<v-switch>` / `<v-checkbox>` 状态联动）。
  3. `tree-graph-sync`：大纲树与节点画布双向联动工作台（`<v-tree selection-mode="multiple" draggable-items>` 过滤/拖拽重排/多选定位与 `<v-graph auto-delete>` 受控 `node-connected` 连线落盘双向同步）。
  4. `floating-command-toolbar`：Top-Layer 悬浮快捷命令面板（`<v-popup>` `popover="manual"` 突破 `overflow: hidden` 容器裁切 + `<v-input type="search" clearable>` 检索过滤 + `<v-button>` 快捷动作派发）。
  5. `schema-flow-builder`：可视化流程图 / UML 类图建模与 JSON 序列化工作台（`flow-chart` / `class-diagram` 预设切换、`exportGraph()` / `importGraph()` 往返闭环与 `setTheme` + `setSkin` 联动）。
  6. `status-feedback`：状态提示、徽标与折叠详情。
  7. `segmented-filter`：原生单选筛选和空状态。
  8. `textarea-field`：原生多行字段、标签和提示。
  9. `popup-controls`：悬浮提示、非模态面板与菜单。
  10. `split-layout`：可调分栏。
  11. `confirm-copy`：复制反馈与原生模态确认。
  12. `toggle-toolbar`：共享焦点入口的格式按钮。
  13. `tab-panels`：含独立工具栏的标签页。
- **核心交互铁律**：所有 Blueprint 专页均在当前文档 DOM 中**真实挂载可交互的 `<v-*>` 实例**（绝非静态截图或隔离代码块），顶栏切换 `Light / Dark` 或 `Wireframe / Modern / Cyber / IDE` 皮肤时舞台实时响应，并配套提供元素职责表、Web Components 防踩坑护栏清单与一键复制完整独立 HTML + ESM 代码模板按钮。
