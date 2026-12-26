# 节点分类、元素分类与交互行为规范（Taxonomy & Behavioral Matrix）

- **设计状态**：现行
- **归属**：跨组件交互
- **适用范围**：`@itharbors/ui` 全部组件模块与本地 UI 框架文档展示站（`npm run server`）

---

## 1. 节点分类规范（Node Taxonomy）

在 `@itharbors/ui` 中，“节点（Node）”存在两个正交维度的技术含义：**框架 DOM 渲染层节点**与**画布拓扑层节点**。

### 1.1 框架 DOM 与渲染层级节点（DOM & Rendering Nodes）

所有 UI 组件在浏览器运行时的 DOM 结构统一由以下 **5 类渲染节点** 组合而成：

| 节点类型 | 所在 DOM 域 | 是否可被外部直接操作 | 核心职责与样式定制方式 |
| :--- | :--- | :--- | :--- |
| **1. 宿主元素节点**<br>*(Host Element Node)* | 业务文档树（`v-*` 标签） | **是**（框架唯一公开实例边界） | 承载公共 Attributes / Properties、反射交互状态属性（如 `[focused]`、`[disabled]`）并向外派发 `CustomEvent` |
| **2. 内部骨架结构节点**<br>*(Shadow Part Node)* | 组件 Shadow DOM 内部 | 否（封装隔离） | 构建组件内部盒模型与原生控件；关键节点标注 `part="..."`，供上层通过 `::part()` 定制样式 |
| **3. 投射内容节点**<br>*(Slotted Content Node)* | 宿主 Light DOM（投射入 `<slot>`） | **是**（完全归属上层业务） | 由业务传入的文本、图标或子组件，保留在外部 CSS 作用域中自由排版 |
| **4. 顶层逃逸浮层节点**<br>*(Top-Layer Overlay Node)* | 浏览器 Top Layer（`[popover="manual"]`） | 仅通过宿主受控 | 脱离祖先 `overflow: hidden` 与 `z-index` 层叠限制，实现下拉框、气泡与弹窗的视口级避障定位 |
| **5. 虚拟池复用节点**<br>*(Virtualized Pool Node)* | 复合组件容器内部（如 `<v-tree-item>` 池） | 经由 `registerUpdateItem` 钩子 | 物理 DOM 数量恒定（仅视口可见行数 + `overscan`），随滚动高频改绑不同业务数据切片以支撑十万级数据 |

### 1.2 画布拓扑节点（Graph Topology Nodes in `<v-graph>`）

在 `@itharbors/ui-graph` 节点图引擎中，画布承载的图形节点按语义与皮肤耦合度分为 **5 类**：

| 画布节点分类 | 注册命名空间与类型 | 端口能力 | 职责与视觉特征 |
| :--- | :--- | :--- | :--- |
| **1. 通用结构骨架节点** | `('*', 'node')`（全局内置） | 支持动态 `inputs / outputs` | 零强皮肤绑定的标准三段式（`header / body / ports`）线框卡片节点，引用 `--ui-color-*` 令牌 |
| **2. 通用文本批注节点** | `('*', 'text')`（全局内置） | 无默认端口 | 透明无边框轻量文字节点，用于在画布任意世界坐标添加注释、说明或区域标题 |
| **3. 领域主题预设节点** | 如 `('flow-chart', 'node')`、`('class-diagram', 'class-node')` | 按主题约定 | 面向特定图表领域（流程图、UML 类图等）预置排版结构的扩展节点 |
| **4. 端口锚点子节点** | `<v-graph-node-param>` | 自身即为连接柄 | 嵌套于节点模板内部，声明连线方向（`direction`）、切线朝向（`role`）与数据类型（`type`） |
| **5. 容错兜底诊断节点** | `('*', 'unknown')` / `('*', '*')` | 无 | 当数据传入未注册的 `node.type` 时安全降级展示，防止画布崩溃 |

---

## 2. 元素分类规范（Element Taxonomy）

全框架所有 `<v-*>` 自定义元素按**职责边界与交互模型**严格划分为 **6 大正交类别**（涵盖当前已落地元素及后续规划元素）：

```mermaid
flowchart TD
    UI["@itharbors/ui 元素体系 (6 大正交分类)"]
    C1["1. 排版与静态展示 (Display)"]
    C2["2. 布局与结构容器 (Layout & Container)"]
    C3["3. 动作触发 (Action)"]
    C4["4. 表单录入与选择 (Form & Selection)"]
    C5["5. 浮层与定位 (Overlay & Positioning)"]
    C6["6. 复合数据与画布引擎 (Composite & Engine)"]

    UI --> C1
    UI --> C2
    UI --> C3
    UI --> C4
    UI --> C5
    UI --> C6

    C1 --- E1["已落地: v-text | 规划: v-icon, v-tag, v-badge, v-progress"]
    C2 --- E2["已落地: v-panel, v-divider | 规划: v-split, v-tabs, v-collapse"]
    C3 --- E3["已落地: v-button | 规划: v-menu-item"]
    C4 --- E4["已落地: v-input, v-number, v-checkbox, v-switch, v-select | 规划: v-textarea, v-slider, v-radio-group"]
    C5 --- E5["已落地: v-popup | 规划: v-tooltip, v-popover, v-dropdown, v-dialog, v-toast"]
    C6 --- E6["已落地: v-tree (+v-tree-item), v-graph (+v-graph-node, +v-graph-node-param) | 规划: v-table"]
```

图中「规划」保留历史候选名。现行标签以 [CEM](../../custom-elements.json) 为准。已有多行输入、模态确认、分栏、菜单与标签页等[组合方案](./composition.md)，新增标签须重新评估准入。

---

## 3. 各分类元素的统一行为表现规范（Behavioral Matrix）

不同分类的元素在**能否获取焦点、键盘响应、禁用表现、状态反射与事件派发**上必须遵循严格一致的分类契约，严禁同类元素出现矛盾的交互手感。

### 3.1 核心焦点策略（4 种标准焦点模型）

1. **不可获取焦点（`Non-Focusable`）**
   - **适用分类**：**1. 排版与静态展示**（`<v-text>`）、**2. 被动布局与结构容器**（`<v-panel>`、`<v-divider>`）、**5. 纯定位浮层外壳**（`<v-popup>`）。
   - **表现规范**：宿主**严禁**默认设置 `tabindex`；鼠标点击或按 `Tab` 键时元素本身不会获得焦点，不打断页面焦点流，也不反射 `[focused]` 属性（注：容器内部的交互子元素仍各自正常获取焦点；未来如 `<v-tabs>`、`<v-split>` 分隔条等带交互手柄的布局组件，仅其交互手柄可聚焦）。
2. **宿主直接聚焦（`Host-Focusable`）**
   - **适用分类**：**3. 动作触发**（`<v-button>`）、以及无内部文本光标的 **4. 布尔/下拉表单组件**（`<v-checkbox>`、`<v-switch>`）。CEM 也把 `<v-select>` 归入本组，但它的唯一 Tab 停靠点是内部 `trigger`，宿主代理 `focus()` / `blur()`，不要再给宿主加 `tabindex`。
   - **表现规范**：未禁用时上述宿主或选择框触发器默认维持 `tabindex="0"`（参与页面 `Tab` 序列），当设置 `disabled` 时移除焦点能力（`tabindex="-1"` 或失焦）；聚焦期间宿主反射 `[focused]` 并展示焦点轮廓。
3. **内部原生控件代理聚焦（`Delegated-Focus`）**
   - **适用分类**：含原生文本编辑光标的 **4. 文本/数值录入组件**（`<v-input>`、`<v-number>`）。
   - **表现规范**：宿主自身**不设 `tabindex`**（防止按 `Tab` 时宿主与内部 `<input>` 被连续停靠两次）；`Tab` 键焦点直接进入 Shadow DOM 内部的 `<input part="input">`，同时组件捕获内部 `focus / blur` 将状态同步反射到宿主 `[focused]` 上，并在宿主实例上代理暴露 `.focus()` 与 `.blur()` 方法。
4. **容器级单站聚焦 + 内部虚拟焦点漫游（`Composite-Roving-Focus`）**
   - **适用分类**：**6. 复合数据与画布引擎**（`<v-tree>`、`<v-graph>`）。
   - **表现规范**：整个树或画布容器仅作为一个单独的 `Tab` 停靠站（容器宿主 `tabindex="0"`，子单元 `<v-tree-item>` / `<v-graph-node>` 不抢占全局 `Tab` 序列，避免万级节点锁死键盘导航）；焦点进入容器后，由方向键（`<v-tree>` 的 `↑/↓/←/→`）或画布快捷键（`<v-graph>` 的 `Delete / Space / Escape`）驱动内部活动项高亮。

### 3.2 六大分类完整行为矩阵对照表

| 元素分类 | 代表元素 | 能否获取焦点（焦点模型） | 键盘交互契约 | 禁用 / 只读表现 | 核心反射状态属性 | 对外事件契约 | WAI-ARIA 角色 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1. 排版与展示** | `<v-text>` | **否**（`Non-Focusable`） | 无键盘响应 | `[disabled]` 仅做视觉弱化（透明度降低），无交互拦截 | `[disabled]`、`[truncate]`、`[code]` | 不派发交互事件 | 语义内联文本（无冗余 role） |
| **2. 布局与容器** | `<v-panel>`<br>`<v-divider>` | **否**（`Non-Focusable`） | 无键盘响应（透传给内部子元素） | 无 `disabled` 概念 | `[bordered]`、`[dashed]`、`[empty]` | 不派发交互事件 | `<v-divider>` 为 `role="separator"` + `aria-orientation` |
| **3. 动作触发** | `<v-button>` | **能**（`Host-Focusable`，默认 `tabindex="0"`，显式 -1 允许脚本聚焦并跳过 Tab） | `Enter` / `Space` 触发点击并激活 `[active]` 态 | `[disabled]` 或 `[loading]` 时移出焦点流，**硬拦截** `click` 与表单提交 | `[focused]`、`[active]`、`[disabled]`、`[loading]` | 原生 `click`（受禁用/加载态守卫） | `role="button"`、`aria-disabled`、`aria-busy` |
| **4A. 文本/数值录入** | `<v-input>`<br>`<v-number>` | **能**（`Delegated-Focus`，聚焦内部 `<input>`） | 字符输入；`<v-number>` 支持 `↑/↓` 步进、`Enter` 提交变更 | `[disabled]` 禁焦禁改；`[readonly]` **允许聚焦与复制文本**，但禁止修改值与步进 | `[focused]`、`[disabled]`、`[readonly]`、`[invalid]`、`input` 的 `[filled]`/`[empty]`、`number` 的 `[scrubbing]` | 实时变更派发 `input`；确认变更派发 `change`；`v-input` 清空派发 `clear` | 原生 `<input>`。数值框使用 `inputmode="decimal"`，未声明 `spinbutton` |
| **4B. 布尔/选择录入** | `<v-checkbox>`<br>`<v-switch>`<br>`<v-select>` | **能**（`Host-Focusable` / 触发器聚焦） | `Space` 切换勾选；`<v-select>` 支持 `↑/↓` 选值、`Enter` 确认、`Esc` 收起 | `[disabled]` 禁焦禁改，无法展开下拉层 | `[focused]`、`[disabled]`、`[checked]`、`[indeterminate]`、`[open]`、`[invalid]` | 用户操作改变值时派发 `change`（编程式赋值不误触 `change`） | `checkbox` / `switch` / `combobox` + `listbox` |
| **5. 浮层与定位** | `<v-popup>` | **否**（`Non-Focusable`，焦点留在锚点或浮层内容） | 由消费方（如 `<v-select>`）处理 `Esc` 关闭 | 受 `open` 属性开关控制 | 宿主 `[open]`，内部 `popup` 部件的 `data-placement` | 纯定位底座不主动冒泡业务事件 | 透传消费方浮层语义 |
| **6. 复合数据引擎** | `<v-tree>`<br>`<v-graph>` | **能**（`Composite-Roving-Focus`，容器单站聚焦） | `<v-tree>`: `↑/↓/←/→/Home/End/Enter/Space`<br>`<v-graph>`: `Space+拖拽`、`Delete/Backspace`、`Esc` | `<v-tree>` 支持单节点 `item.disabled` 跳过选中与拖拽 | 容器用 `:focus`，树行有 `[selected]`、`[focused]` | 细粒度领域事件（`selection-changed`、`fold-changed`、`item-drop`、`node-*`、`line-*`） | `tree` + `treeitem` / 自定义画布交互区 |

---

## 4. 官方 UI 框架展示站设计规范（`npm run server` 文档页标准）

> 本地预览与测试站的完整视觉设计风格（色彩、字体、间距）、元素路由与父子展示关系、简单元素专页与复杂引擎（`Graph` / `Tree`）多场景工作台专页规范以及视觉参考设计图，已独立成篇，请以 **[本地预览与文档测试站设计规范](./preview-site.md)** 为准。

核心信息架构摘要：

1. **框架级设计规范总览区（Design System Guidelines）**：
   - 清晰呈现框架哲学（“给 UI 的框，由上层定义样式”）、**节点分类**、**6 大元素分类**与**焦点/键盘/状态行为表现矩阵**。
   - 提供全局实时的 **主题与皮肤切换控制台**（如 Light / Dark 切换、极简默认线框态 vs 外部 `::part()` 定制皮肤一键对比），直观验证所有组件遵守无强皮肤绑定契约。
2. **逐元素规范卡片与实时交互沙盒（Per-Element Documentation & Live Demo）**：
   - 按 6 大元素分类组织侧边导航与主体章节。
   - **目标**为每个已发布标签提供说明与展示单元。当前独立页面覆盖范围见[预览路由](../tooling/preview.md#数据和路由)。设计要求至少包含：
     1. **头部元信息**：标签名（如 `<v-input>`）、所属分类标签、**焦点行为标记**（如“不可聚焦” / “宿主聚焦” / “代理聚焦” / “容器漫游聚焦”）、按需导入路径与 Gzip 体积徽标。
     2. **一句话职责与行为说明**：说明该元素提供什么结构骨架、封装了哪些键盘/指针/定位能力。
     3. **实时可操作展示区（Live Interactive Demo）**：直接渲染真实可交互的组件实例（覆盖常规态、变体属性、禁用/只读/错误等状态，方便直接用鼠标和 `Tab`/方向键测试焦点表现）。
     4. **样式解剖速查（Anatomy & Contract）**：列出该元素开放的 `part` 名称、核心属性及对外事件。

### 表单焦点补充

关联的 label 激活时，v-input、v-number、v-select 聚焦内部 input 或 trigger，宿主不增加 Tab 停靠点。v-checkbox 和 v-switch 聚焦宿主并切换一次，Space 重复键不再次切换。组合输入及兼容键码 229 不激活控件或提交表单。fieldset 的有效禁用与显式 disabled 均阻止交互，解除父级禁用后保留自身 disabled。可选组合见[字段关联与提交](../components/primitives.md#字段关联与提交)。
