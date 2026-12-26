# `@itharbors/ui-graph` 节点图核心架构设计

- **设计状态**：现行
- **归属**：graph
- **关联规范**：[数据模型与事件协议](./graph-events.md) · [公开导出](../../element/graph/source/index.ts)
- **源码目标位置**：`element/graph/source/`
- **注册标签**：`<v-graph>`（图画布）、`<v-graph-node>`（节点容器）、`<v-graph-node-param>`（端口锚点）
- **职责定位**：面向流程图（`flow-chart`）、UML 类图（`class-diagram`）、动画状态机与蓝图/材质节点编辑器的高性能可扩展图画布组件，基于 `@itharbors/ui-core` 实现**三层混合渲染**、**内存几何缓存**、**邻接边实时增量更新**与**二级通配符插件体系**。

---

## 1. 设计目标与正交分层

`<v-graph>` 将复杂节点图编辑拆解为四个正交层次：
1. **画布视口（Viewer）**：管理 HiDPI 无限网格背景、原点坐标轴、光标锚定缩放（Zoom-to-Cursor）、多手势平移（中/右键及 `Space + 左键`）、矩形框选（`selectBox`）与全图自适应导航（`fitView` / `focusNode`）。
2. **节点单元（`<v-graph-node>`）**：管理节点坐标、网格吸附（`snapToGrid`）、选中态、拖拽会话，以及基于 `BaseElement.applyShadowContent` 的 Shadow DOM 样式共享与隔离。
3. **参数端口（`<v-graph-node-param>`）**：声明节点的输入/输出连接锚点，约束数据流向（`direction`）、切线出射朝向（`role`）与数据类型（`type`）。
4. **矢量连线（SVG `<g line-uuid>`）**：内置直线（`straight`，含自环圆弧）、三次贝塞尔曲线（`curve`）与圆角正交曼哈顿折线（`orthogonal`），支持自定义 SVG 渲染扩展。

---

## 2. 三层混合渲染架构与视口数学模型

### 2.1 DOM 层次结构
```html
<canvas id="meshes"></canvas>
<div id="dom-box">
    <svg id="lines"></svg>
    <div id="nodes"></div>
</div>
<div class="select-box"></div>
```

```mermaid
flowchart TD
    Host["v-graph (:host 视口裁剪与焦点容器)"]
    Canvas["Layer 1: canvas#meshes (HiDPI 2D 网格与原点十字基准轴)"]
    DomBox["#dom-box (CSS transform: translate(offset) scale(scale))"]
    SVG["Layer 2: svg#lines (常驻可见，邻接边实时增量更新)"]
    Nodes["Layer 3: div#nodes (v-graph-node 共享 CSSStyleSheet 节点)"]
    SelectBox["Overlay: div.select-box (框选半透明选区)"]

    Host --> Canvas
    Host --> DomBox
    Host --> SelectBox
    DomBox --> SVG
    DomBox --> Nodes
```

### 2.2 坐标系与光标锚定缩放（Zoom-to-Cursor）
- **原点校准（`calibration`）**：以 `<v-graph>` 视口几何中心为世界坐标 `(0, 0)`，即 `calibration = { x: width / 2, y: height / 2 }`。
- **画布局部屏幕坐标 `(sx, sy)` 转世界坐标（`convertCoordinate(sx, sy)`）**：
  *(注：`sx = clientX - graphRect.left`, `sy = clientY - graphRect.top`，严禁使用易受子元素干扰的 `event.offsetX/Y`)*
  $$x_{\text{graph}} = \frac{sx - \text{calibration}.x - \text{offset}.x}{\text{scale}}, \quad y_{\text{graph}} = \frac{sy - \text{calibration}.y - \text{offset}.y}{\text{scale}}$$
- **光标中心缩放公式**：
  当滚轮或触控板捏合使缩放比例从 $s_0$ 变为 $s_1 = \text{clamp}(s_0 \cdot k,\ \text{minScale},\ \text{maxScale})$（默认区间 `[0.2, 3.0]`）时，为保持光标点 `(sx, sy)` 下的世界坐标不动，同步更新 `offset`：
  $$\text{offset}_1.x = (sx - \text{calibration}.x) - \frac{sx - \text{calibration}.x - \text{offset}_0.x}{s_0} \times s_1$$
  $$\text{offset}_1.y = (sy - \text{calibration}.y) - \frac{sy - \text{calibration}.y - \text{offset}_0.y}{s_0} \times s_1$$

### 2.3 HiDPI 网格与明暗主题集成
- `resizeCanvas` 读取 `dpr = window.devicePixelRatio || 1`，设置物理像素尺寸 `canvas.width = Math.round(box.width * dpr)`、`canvas.height = Math.round(box.height * dpr)`，并执行 `ctx.setTransform(dpr, 0, 0, dpr, 0, 0)` 保证 Retina 屏幕线条锐利。
- 当 `GraphOption` 未显式指定 `backgroundColor` 或 `gridColor` 时，默认回退至 `@itharbors/ui-core` 的主题令牌 `--ui-color-bg` 与 `--ui-color-grid`，原生兼容 Light / Dark 模式。

---

## 3. 核心类结构与二级类型注册表

### 3.1 组件公共 API

```mermaid
classDiagram
    class BaseElement
    class GraphElement {
        +convertCoordinate(sx, sy) Position
        +generateNode(type?) NodeInfo
        +addNode(node, id?) string
        +removeNode(id) NodeInfo | undefined
        +getNode(id) NodeInfo | undefined
        +setNodeDetail(id, details)
        +getNodeDetail(id)
        +queryNodeElement(id)
        +generateLine(type?, details?) LineInfo
        +addLine(line, id?) string | undefined
        +removeLine(id) LineInfo | undefined
        +getLine(id) LineInfo | undefined
        +setLineDetail(id, details)
        +getLineDetails(id)
        +queryLineElement(id)
        +clear()
        +fitView(padding?) void
        +focusNode(id) boolean
        +exportGraph() GraphInfo
        +importGraph(data) void
        +getSelectedNodeList() SelectNodeInfo[]
        +getSelectedLineList() SelectLineInfo[]
        +clearAllBlockSelected()
        +clearAllLineSelected()
        +startConnect(lineType, nodeUUID, paramName?, paramDirection?, details?, pointerEvent?)
        +hasConnect() boolean
        +stopConnect()
    }
    class GraphNodeElement {
        +getHost() Element | undefined
        +startMove(pointerEvent?)
        +stopMove()
        +startConnect(type, param?, paramDirection?, details?, pointerEvent?)
        +hasConnect() boolean
        +stopConnect()
        +select(option)
        +unselect()
        +clearOtherSelected()
        +bindDefaultParamEvent()
        +bindDefaultMoveEvent()
        +forceReloadSkin()
        +onUpdate()
    }
    class GraphNodeParamElement {
        <<v-graph-node-param>>
        +attribute name
        +attribute direction
        +attribute type
        +attribute role
    }

    BaseElement <|-- GraphElement
    BaseElement <|-- GraphNodeElement
    BaseElement <|-- GraphNodeParamElement
```

### 3.2 二级通配符注册表（`manager.ts`）
`manager.ts` 以 `graphType`（对应 `<v-graph type="...">`）为一级命名空间、`nodeType / lineType` 为二级类型键，支持 `'*'` 通配回退：

| 注册 API | 查询回退链（Fallback Chain） | 职责 |
| :--- | :--- | :--- |
| `registerGraphOption(graphType, option)` | 以指定图类型的配置覆盖 `'*'` 的同名字段，缺省为 `{}` | 定义图背景、网格、缩放上下限与网格吸附配置 |
| `registerNode(graphType, nodeType, option)` | `(graphType, nodeType)` -> `('*', nodeType)` -> `('*', '*')` | 定义节点 `template`、`style` 及 `onInit` / `onUpdate`（内部通过 `applyShadowContent(..., "${graphType}:${nodeType}")` 共享 `CSSStyleSheet`） |
| `registerLine(graphType, lineType, option)` | `(graphType, lineType)` -> `('*', lineType)` -> `('*', '*')` | 定义连线 SVG `template`、`style` 及 `updateSVGPath` |
| `registerGraphFilter(graphType, filter)` | `graphType.lineFilter` -> `'*'.lineFilter` | 连线合法性校验（默认 `*` 在两端端口信息均存在时要求 `input.type === output.type`） |

### 3.3 内置通用骨架节点、连线器与安全主题
- **三种全局内置通用节点类型（`*` 命名空间，零强皮肤绑定）**：
  1. **`node`（通用卡片骨架节点）**：标题取 `title ?? label`，正文取 `content`。`inputs` 与 `outputs` 均接受字符串或 `{ name: string, label?: string, type?: string, role?: string }` 组成的数组，暴露 `base`、`header`、`body`、`ports` 四个部件，全部采用 `--ui-color-surface` / `--ui-color-border` / `--ui-color-text` 极简线框令牌，开箱即可搭建通用节点图。
  2. **`text`（通用文本/批注节点）**：透明无框线轻量排版节点，支持 `{ text?: string, label?: string }`，暴露 `base`、`text` 两个部件，用于在画布任意坐标放置说明文字或分组标题。
  3. `unknown`：未注册节点类型的安全降级兜底显示。
- **三种全局内置连线类型（`*`）**：
  1. `straight`：直线连接（起止为同一节点时自动渲染右上角自环圆弧），带方向箭头。
  2. `curve`：三次贝塞尔曲线（带 10px 透明点击热区 `path.background` 与控制点最小延伸保护 `cm = 100`）。
  3. **`orthogonal`**：带圆角过渡（默认 `radius = 8`）的正交曼哈顿折线（根据端点朝向 `role` 或法向主轴自动规划水平/垂直正交折点，带 10px 透明点击热区与终点箭头）。
- **内置主题安全规范**：`flow-chart` 与 `class-diagram` 主题渲染文本字段（如 `details.label`、类名、属性签名）时一律默认使用 `textContent`，防止包含泛型尖括号（如 `Map<string, Node>`）时被 HTML 解析器截断或引发 XSS。

---

## 4. 几何缓存、邻接索引与确定性单帧管线

### 4.1 内存几何尺寸缓存（`GeometryCache`）
为彻底消除拖拽与框选期间高频调用 `getBoundingClientRect()` 引发的强制同步布局回流：
- `<v-graph>` 在 `onMounted` 中维护单个共享 `ResizeObserver`（由 `addDisposer` 自动释放），监听所有 `<v-graph-node>` 的尺寸变化。
- 为每个 `nodeId` 缓存未缩放逻辑尺寸 `{ width, height }` 及内部各 `<v-graph-node-param name="...">` 相对节点中心的未缩放偏移 `{ x, y, role }`。
- `ParamConnectData` 端点定位（含 `'normal'` 端口偏移、`'snap'` 边框四向中点吸附、`'shortest'` 射线矩形几何交点 `intersect`）以及 `selectBox` 框选包围盒相交测试，**全部基于内存缓存的几何数据与 `node.position` 纯数学计算**。

### 4.2 邻接边索引与实时跟手更新（移除 `#lines[hidden]`）
- **常驻显示连线**：**严禁**在平移画布或拖拽节点时隐藏 `#lines`。
  - 画布平移（`offset` 变更）与缩放（`scale` 变更）时，`#lines` 与 `#nodes` 同处 `#dom-box` 内由 CSS `transform` 硬件加速同步变换，平移期间无需重算任何 SVG 路径。
- **邻接映射表（`Map<nodeId, Set<lineId>>`）**：
  - 维护每个节点关联的所有连线 ID 集合。
  - 拖拽选中的节点集合移动时，仅提取受影响节点的关联边并集 `dirtyLineIds`，在当前帧**只增量重算这些关联边的 `updateSVGPath`**，时间复杂度为 $O(E_{\text{incident}})$。
  - 调用 `removeNode(id)` 删除节点时，自动遍历其邻接边集合级联调用 `removeLine(lineId)`（对已入图的边同步派发 `line-removed`）。仅在排队的边会被静默取消。

### 4.3 确定性单帧渲染顺序（消除 `setTimeout(20)`）
依托 `BaseElement.onRender` 帧合并调度，抛弃旧版 `addLine` 中的 `setTimeout(..., 20)` 延时 Hack：
1. `addNode(node, id?)` 同步写入 `nodes[uuid]` 并触发 `requestRender()`，立即返回 `uuid`。
2. `addLine(line, id?)`：
   - 已入图与排队中的连线共用 ID 空间。重复 ID 和预览保留 ID `connect-param-line` 均返回 `undefined`，原有连线、索引和选中态保持不变。要复用普通 ID，请先移除旧线。
   - 若起止节点及端口元数据已在内存/DOM 就绪，立即同步执行 `lineFilter`：不通过则返回 `undefined`；通过则同步写入 `lines[uuid]`、更新邻接表并触发 `requestRender()`。
   - 若起止节点属于同一同步代码块内刚通过 `addNode` 添加、尚未完成首次 DOM 挂载的节点，先登记入 `_deferredLinesQueue` 并返回 `uuid`。此时 ID 仅表示已排队，需等 `line-added` 确认。调用 `removeLine(id)` 取消排队时返回待定连线，不触发 `line-removed`。
3. [`onRender`](../../element/graph/source/element/graph/index.ts) 按以下顺序处理变更：
   - **Step 0（视口与网格）**：有视口变更时，先更新 `#dom-box` 的缩放和平移变量、画布尺寸与网格，保证后续测量使用当前比例。
   - **Step 1（节点同步）**：增删更新 `<v-graph-node>` DOM 并派发新增节点的 `node-added`。
   - **Step 2（几何测量）**：对本帧新增或模板变更的节点读取一次初始尺寸与端口偏移写入 `GeometryCache`。
   - **Step 3（连线校验与更新）**：处理待定队列，跳过端点缺失或 `lineFilter` 拒绝的项。全量或增量执行 `renderLine`，再为已加入的非预览线派发 `line-added`。
   - **Step 4（框选）**：若 `selectBox` 改变，更新选区并同步选中状态。

---

## 5. 交互手势规范

### 5.1 统一 `PointerEvent` 与画布导航
所有指针交互均基于 `pointerdown / pointermove / pointerup`（配合 `mountSignal` 管理监听）：
- **框选**：空白处左键（未按 `Space`）拖拽更新 `selectBox`，实时计算与节点缓存包围盒的交集并同步选中态。
- **平移**：中键拖拽、右键拖拽，或按住 **`Space` 键 + 左键拖拽**。
- **节点拖拽与网格吸附**：拖拽节点时，若当前图配置的 `GraphOption.snapToGrid === true`，目标坐标按 `snapSize`（默认 `10`）取整吸附：`Math.round(pos / snapSize) * snapSize`。

### 5.2 双模式无缝连线手势（Drag-to-Connect & Click-to-Connect）

```mermaid
sequenceDiagram
    participant User as "用户指针 / 键盘"
    participant Port as "端口或节点"
    participant Graph as "GraphElement"

    User->>Port: pointerdown 触发 startConnect
    Graph->>Graph: 创建跟随指针的临时预览线 'connect-param-line'
    loop pointermove
        User->>Graph: 移动指针 (clientX/Y -> convertCoordinate)
        Graph->>Graph: 实时刷新预览线终点
    end
    alt 模式 A：按住拖拽至另一端口/节点上方释放 (pointerup)
        User->>Port: 在有效目标上 pointerup
        Graph->>Graph: stopConnect() 清除预览线并组装 LineInfo
        Graph-->>User: 宿主派发 node-connected 事件
    else 模式 B：原地轻点释放 (位移 < 4px)
        User->>Port: 原地 pointerup
        Graph->>Graph: 保持连接预览态跟随指针移动
        alt 随后点击目标端口/节点
            User->>Port: pointerdown 目标
            Graph->>Graph: stopConnect() 并向宿主派发 node-connected
        else 点击画布空白处或按下 Escape
            User->>Graph: 空白处 pointerdown / Escape
            Graph->>Graph: stopConnect() 取消连接
        end
    end
```

### 5.3 视口导航与序列化方法

| 方法签名 | 说明 |
| :--- | :--- |
| `fitView(padding?: number): void` | 计算所有节点的整体世界包围盒，自动调整 `scale` 与 `offset` 使全图留白 `padding`（默认 `40px`）居中显示 |
| `focusNode(id: string): boolean` | 保持当前 `scale` 不变，平移 `offset` 将指定节点的几何中心对齐至视口中心 |
| `geometryCache` | 公开的几何查询接口。用 `getNodeGeometry(nodeId)` 或 `getPortGeometry(nodeId, paramName)` 读取最近一次帧内测量的结果。首次测量前或删除后可返回 `undefined`。数据由图维护，调用方只读，布局变化后等下一帧测量再取值 |
| `isSpacePressed(): boolean` | 查询本图的空格键平移状态。宿主收到来自非编辑区域的空格按下事件时置位，松键、失焦或移除后复位。作用域限于当前图 |
| `exportGraph(): GraphInfo` | 导出纯 JSON 图快照 `{ version: 1, scale, offset, option, nodes, lines }`（深拷贝并剔除临时预览线，包含当前帧仍待校验的连线） |
| `importGraph(data: GraphInfo): void` | 先[校验并复制版本 1 的快照](./graph-events.md)，通过后再替换当前图。无效缩放取 `1`，无效偏移归零。`option` 仅供导出记录，图类型仍由宿主 `type` 决定 |

## 按需加载预设

导入 `@itharbors/ui-graph/flow-chart` 使用[流程图节点](../../element/graph/source/theme/flow-chart.ts)（图类型 `flow-chart`，节点类型 `node`）。导入 `@itharbors/ui-graph/class-diagram` 使用[类图节点](../../element/graph/source/theme/class-diagram.ts)（图类型 `class-diagram`，节点类型 `class-node`）。

[子路径导出](../../element/graph/package.json)中，ESM 预设使用 `bundle/*.preset.js`，从同目录 `ui-graph.esm.js` 导入注册函数。CommonJS 使用 `dist/theme`，对应 `dist/index`。两种模块格式分别共享各自主入口的注册表。原有 `*.esm.js` 独立主题包仍可单独加载。
