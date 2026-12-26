# `@itharbors/ui-graph` 数据模型与事件协议

- **设计状态**：现行
- **归属**：graph
- **关联架构文档**：[`@itharbors/ui-graph` 节点图核心架构设计](./graph.md)

---

## 1. 核心数据模型（`interface.ts`）

### 1.1 图序列化结构（`GraphInfo`）
[类型定义](../../element/graph/source/interface.ts)供 `exportGraph()` 与 `importGraph(data)` 使用。导出的 `option` 取自当前类型的注册配置，导入不会应用该字段。需要恢复配置时用 `registerGraphOption` 注册，并设置宿主 `type`。

导入接受 `version: 1`，`nodes`、`lines` 必须是按 ID 索引的对象，不能是数组。ID 不能为空或 `__proto__`。节点和连线需要字符串类型名，节点坐标须为有限数，连线两端须指向快照中的节点。预览线 `connect-param-line` 会跳过。版本或上述结构检查失败时保留当前图。调用方仍需校验自定义业务数据和端口约束。

```ts
export interface GraphInfo {
    version: number;                         // 数据格式版本号（当前为 1）
    scale: number;                           // 视口缩放比例
    offset?: { x: number; y: number };       // 视口平移偏移量（缺省为 { x: 0, y: 0 }）
    option: GraphOption;                     // 图配置快照
    nodes: { [uuid: string]: NodeInfo };     // 节点字典
    lines: { [uuid: string]: LineInfo };     // 连线字典
}
```

### 1.2 图视口与交互配置（`GraphOption`）
通过 `registerGraphOption(graphType, option)` 注册：

| 字段 | 类型 | 默认回退值 | 说明 |
| :--- | :--- | :--- | :--- |
| `backgroundColor` | `string?` | `var(--ui-color-bg)` | 画布背景色 |
| `gridSize` | `number?` | `50` | 网格基准像素间距（随 `scale` 缩放） |
| `gridColor` | `string?` | `var(--ui-color-grid)` | 网格线颜色 |
| `showOriginPoint` | `boolean?` | `false` | 是否在 `(0, 0)` 原点绘制圆点与十字基准轴 |
| `originPointColor` | `string?` | `var(--ui-color-text-secondary)` | 原点与十字轴颜色 |
| `minScale` | `number?` | `0.2` | 最小允许缩放比例 |
| `maxScale` | `number?` | `3.0` | 最大允许缩放比例 |
| `snapToGrid` | `boolean?` | `false` | 拖拽节点时是否开启网格坐标吸附 |
| `snapSize` | `number?` | `10` | 开启 `snapToGrid` 时的吸附步长 |

### 1.3 节点与连线结构（`NodeInfo` & `LineInfo`）

```ts
export interface NodeInfo {
    type: string;                        // 节点渲染类型（匹配 registerNode 的 nodeType）
    position: { x: number; y: number };  // 相对画布世界原点 (0,0) 的坐标
    details: { [key: string]: any };     // 传递给节点模板 onInit / onUpdate 的业务载荷
}

export interface LineInfo {
    type: string;                        // 连线渲染类型（'straight' | 'curve' | 'orthogonal' 或自定义类型）
    details: { [key: string]: any };     // 附加业务描述信息
    input: {
        node: string;                    // 起始节点 UUID
        param?: string;                  // 起始端口 name（省略则连接至节点整体边框）
        __fake?: NodeInfo;               // 内部交互连线过程中使用的临时跟随锚点（序列化时剔除）
    };
    output: {
        node: string;                    // 目标节点 UUID
        param?: string;                  // 目标端口 name（省略则连接至节点整体边框）
        __fake?: NodeInfo;               // 内部交互连线过程中使用的临时跟随锚点（序列化时剔除）
    };
}
```

### 1.4 宿主与端口 HTML 属性契约

#### `<v-graph>` 宿主 Attributes
| Attribute | 取值范围 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `type` | `string` | `'default'` | 激活的图类型命名空间（如 `'flow-chart'`、`'class-diagram'`） |
| `auto-delete` | `boolean`（布尔属性） | `false` | 当画布聚焦按下 `Delete / Backspace` 且 `delete-requested` 未被 `preventDefault()` 时，是否自动删除当前选中连线与节点 |

[图引擎](../../element/graph/source/element/graph/index.ts)将节点标识写入 `<v-graph-node>` 的 `node-uuid` 属性。[节点连接逻辑](../../element/graph/source/element/graph-node.ts)读取该值来定位起点。应用通过图的数据接口维护节点，避免直接修改内部元素的标识。

#### `<v-graph-node-param>` 端口 Attributes
| Attribute | 取值范围 | 说明 |
| :--- | :--- | :--- |
| `name` | `string`（必填） | 节点内唯一的端口标识符 |
| `direction` | `'input' \| 'output'` | 端口数据流向 |
| `role` | `'up' \| 'down' \| 'left' \| 'right' \| 'all'` | 连线离开/进入该端口的切线朝向（默认 `'all'`） |
| `type` | `string` | 端口数据类型，供 `GraphFilter.lineFilter` 校验兼容性 |

---

## 2. 事件架构与通信协议

`<v-graph>` 严格保持双层事件隔离：
1. **内部协调事件（派发目标：`graph.shadowRoot`）**：`bubbles: false`，仅供内部子元素与画布状态机通信，不向外部泄露。
2. **外部公开通知事件（派发目标：`<v-graph>` 宿主元素）**：**所有对外状态通知（含单击、框选、批量清空取消选中、级联删除）一律统一由 `<v-graph>` 宿主元素派发**，杜绝事件分散在内部子节点或 `shadowRoot` 上的不一致行为；宿主事件默认 `bubbles: false`、`cancelable: false`，请直接监听宿主。仅 `delete-requested` 可取消。`node-connected` 是受控意图，载荷仅含 `line`，校验后由消费方调用 `addLine`。详见[事件类型](../../element/graph/source/element/event-interface.ts)。

```mermaid
flowchart LR
    subgraph ShadowDOM["v-graph ShadowRoot (内部隔离域)"]
        Node["v-graph-node"]
        Line["SVGGElement (g[line-uuid])"]
        Root["shadowRoot 事件总线"]
        Node -->|"select-node / move-node / connect-node"| Root
        Line -->|"select-line"| Root
    end

    Host["v-graph 宿主元素 (唯一对外事件源)"]
    Consumer["外部业务监听器"]

    Root -->|"状态变更确认"| Host
    Host -->|"node-* / line-* / selection-changed / delete-requested"| Consumer
```

### 2.1 外部公开通知事件（监听目标：`<v-graph>` 元素）

#### 节点相关事件

| 事件名 | `event.detail` 类型签名 | 触发时机 |
| :--- | :--- | :--- |
| `node-added` | `{ id: string, node: NodeInfo }` | `addNode()` 写入并在帧渲染挂载后触发 |
| `node-changed` | `{ id: string, node: NodeInfo }` | 调用 `setNodeDetail(id, details)` 更新节点详情后触发 |
| `node-position-changed` | `{ moveList: Array<{ id: string, source: {x: number, y: number}, target: {x: number, y: number} }> }` | 节点拖拽结束且坐标实际发生位移后汇总触发 |
| `node-removed` | `{ id: string, node: NodeInfo }` | `removeNode(id)` 删除节点后触发（先对已入图的关联边触发 `line-removed`，排队项静默取消） |
| `node-selected` | `{ id: string, node: NodeInfo }` | 节点从非选中变为选中状态时触发（含点击选中与框选命中） |
| `node-unselected` | `{ id: string, node: NodeInfo }` | 节点从选中变为非选中状态时统一在 `<v-graph>` 宿主触发（含单节点取消、框选移出及 `clearAllBlockSelected`） |
| `node-connected` | `{ line: LineInfo }` | 用户通过拖拽或点击-点击完成两端连接手势后触发（外部在此回调中决定是否调用 `addLine(detail.line)`） |

#### 连线相关事件

| 事件名 | `event.detail` 类型签名 | 触发时机 |
| :--- | :--- | :--- |
| `line-added` | `{ id: string, line: LineInfo }` | `addLine()` 通过校验且完成帧内连线渲染后触发。取得排队 ID 不保证通过校验。与已入图或排队项重复的 ID 会被拒绝 |
| `line-changed` | `{ id: string, line: LineInfo }` | 调用 `setLineDetail(id, details)` 更新连线详情后触发 |
| `line-removed` | `{ id: string, line: LineInfo }` | 仅移除已入图连线时触发，包括删除节点时的级联移除。`removeLine(id)` 取消排队或排队校验失败均不触发 |
| `line-selected` | `{ id: string, line: LineInfo }` | 连线从非选中变为选中状态时触发 |
| `line-unselected` | `{ id: string, line: LineInfo }` | 连线从选中变为非选中状态时统一在 `<v-graph>` 宿主触发（含单个取消与 `clearAllLineSelected`） |

#### 画布级汇总与键盘意图事件

| 事件名 | `event.detail` 类型签名 | 可取消 (`cancelable`) | 触发时机 |
| :--- | :--- | :--- | :--- |
| `selection-changed` | `{ nodes: SelectNodeInfo[], lines: SelectLineInfo[] }` | `false` | 当前选中的节点或连线集合发生变更时汇总触发一次（框选时每帧合并触发，避免属性面板高频抖动） |
| `delete-requested` | `{ nodes: SelectNodeInfo[], lines: SelectLineInfo[] }` | `true` | 画布聚焦且存在选中项时按下 `Delete` 或 `Backspace` 触发；若设置了 `auto-delete` 属性且未被 `preventDefault()`，画布随后自动移除这些连线与节点 |

### 2.2 内部协调事件（派发目标：`graph.shadowRoot`）

| 事件名 | `event.detail` 类型签名 | 内部行为说明 |
| :--- | :--- | :--- |
| `select-node` | `{ target: GraphNodeElement, clearLines: boolean, clearNodes: boolean }` | 请求选中目标节点，并按标志位清空其他已选节点/连线 |
| `unselect-node` | `{ target: GraphNodeElement }` | 请求取消目标节点的选中状态 |
| `clear-select-node` | `{}` | 请求清空所有已选中的节点 |
| `move-node` | `{ node: GraphNodeElement, pointerEvent?: PointerEvent \| MouseEvent }` | 启动对当前已选节点集合的指针跟随拖拽会话 |
| `interrupt-move-node` | `{}` | 强制中断正在进行的节点拖拽会话 |
| `connect-node` | `{ lineType: string, node: string, param?: string, paramDirection?: 'input' \| 'output', details?: Record<string, any>, pointerEvent?: PointerEvent \| MouseEvent }` | 启动或完成一次交互式连线操作 |
| `interrupt-connect-node` | `{}` | 中断当前未完成的交互连线 |
| `select-line` | `{ target: SVGGElement, additive?: boolean }` | 请求选中目标 SVG 连线组 |
| `unselect-line` | `{ target: SVGGElement }` | 请求取消目标 SVG 连线组的选中状态 |
| `clear-select-line` | `{}` | 请求清空所有已选中的连线 |
