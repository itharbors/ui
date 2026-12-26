# `@itharbors/ui-tree` 树形视图设计规范

- **设计状态**：现行
- **归属**：tree
- **源码目标位置**：`element/tree/source/`
- **注册标签**：`<v-tree>`（虚拟滚动树容器）、`<v-tree-item>`（可复用行单元）
- **职责定位**：面向 IDE 资源管理器、引擎场景大纲视图与十万级列表场景，基于 `@itharbors/ui-core` 提供**固定 DOM 池虚拟滚动**、**选中与键盘导航**、**关键字/谓词过滤**、**受控拖拽重排意图事件**及**自定义行模板**能力。

---

## 1. 数据模型设计

树组件严格区分“外部业务嵌套树结构（`TreeItem`）”与“内部虚拟滚动扁平缓存结构（`TreeItemRenderData`）”（定义于 `element/tree/source/interface.ts`）：

```ts
/** 外部输入节点结构 */
export interface TreeItem<T = any> {
    id?: string;              // 节点唯一标识；若省略，扁平化时按树路径自动生成稳定 id（如 "0/2/1"）
    name?: string;            // 显示文本（默认使用 textContent 安全渲染）
    fold?: boolean;           // 是否折叠子节点（默认 false 即展开）
    disabled?: boolean;       // 是否禁用选中与拖拽（默认 false）
    isLeaf?: boolean;         // 显式指定是否为叶子节点（预留轻量懒加载：isLeaf=false 时即使 children 为空也显示箭头）
    details?: T;              // 业务自定义挂载载荷
    children?: TreeItem<T>[]; // 子节点数组
}

/** 内部扁平化渲染结构 */
export interface TreeItemRenderData<T = any> {
    id: string;               // 规范化后的唯一节点 ID
    name: string;             // 规范化后的显示文本
    fold: boolean;            // 当前折叠状态
    arrow: boolean;           // 是否显示折叠箭头（isLeaf === false || Array.isArray(children) 时为 true，isLeaf === true 时强制为 false）
    disabled: boolean;        // 是否禁用
    tab: number;              // 缩进层级深度（根节点为 0，每层 +1）
    parentId: string | null;  // 父节点 ID（根节点为 null，用于键盘 ← 跳转父级及过滤祖先保留）
    index: number;            // 在全量 cacheList 中的索引
    data: TreeItem<T>;        // 指向原始输入节点对象的引用
}
```

### 数据转换与可见列表管线
```mermaid
flowchart LR
    Raw["TreeItem[] (原始树)"] -->|"convertTreeToList"| Cache["cacheList + idMap (全量扁平缓存)"]
    Cache -->|"updateList (应用 filter 与 fold 折叠裁剪)"| Visible["list (当前可见行列表)"]
    Visible -->|"scrollTop + overscan"| Pool["itemArray (固定 DOM 池局部渲染)"]
```

1. **全量扁平化（`convertTreeToList`）**：调用 `setTreeData(tree)` 时深度优先遍历生成 `cacheList` 并构建 `Map<string, TreeItemRenderData>`（`idMap`），确保按 `id` 查找、定位父节点均为 `O(1)`。
2. **过滤与折叠裁剪（`updateList`）**：
   - **无过滤激活时**：线性扫描 `cacheList`，当节点 `fold === true` 时跳过后续所有 `item.tab > foldTab` 的子孙项，生成 `list`。
   - **有过滤条件（`filterFn`）激活时**：先标记所有匹配 `filterFn(item.data)` 的节点，并沿 `parentId` 向上标记其全部祖先链为可见，线性输出所有被标记节点（过滤态下忽略祖先原本的 `fold` 折叠态以直接展示命中路径；仅应用和清除过滤不会改写 `fold`，清除后按当前 `fold` 展示）。

---

## 2. 虚拟滚动与容器自适应机制

### 2.1 容器尺寸自适应与缓冲池（`ResizeObserver` + `Overscan`）
- **动态高度监听**：在 `BaseElement.onMounted()` 中创建 `ResizeObserver` 监听 `<v-tree>` 宿主尺寸变化（通过 `this.addDisposer(() => observer.disconnect())` 自动托管清理），实时更新可视行数 `maxDisplayLine`（彻底解决容器缩放或从隐藏面板切换显示时空白的问题）。
- **DOM 池容量与缓冲行（`overscan`）**：
  - 设单行高度为 `lineHeight`（默认 `24`，可通过属性或 API 配置），上下总缓冲行数为 `overscan`（默认 `4` 行）。
  - 池容量公式：
    $$\text{poolSize} = \lceil \text{viewportHeight} / \text{lineHeight} \rceil + \text{overscan}$$
  - `<section class="content">` 内仅维护 `poolSize` 个 `<v-tree-item>` 实例；数据不足 `poolSize` 时多余行设置 `hidden`。

### 2.2 精确行定位与百万像素高度上限突破
为兼顾常规列表的像素级精确对齐与超大规模（十万~百万行）突破浏览器 CSS 像素高度上限：
- **常规模式（`totalHeight = lineHeight * list.length <= 1,000,000px`）**：
  - `<section class="content">` 高度设为真实 `totalHeight`，步进 `lineOffset = lineHeight`。
  - 顶部起始行直接精确计算：
    $$\text{offsetLine} = \max\left(0,\ \min\left(\lfloor \text{scrollTop} / \text{lineHeight} \rfloor,\ \text{list.length} - \text{poolSize}\right)\right)$$
- **超限压缩模式（`totalHeight > 1,000,000px`）**：
  - `<section class="content">` 物理高度封顶为 `1,000,000px`。
  - 单行虚拟步进换算为：
    $$\text{lineOffset} = \frac{1000000 - \text{poolHeight}}{\text{totalHeight} - \text{poolHeight}} \times \text{lineHeight}$$
  - 滚动时按滚动百分比 `scrollTop / (scrollHeight - clientHeight)` 映射回 `offsetLine`。

### 2.3 接入底座 `onRender` 帧合并渲染
移除手写的 rAF 节流锁，统一在 `BaseElement.onRender(changedProps)` 中同步 `<section class="content">` 的 CSS 变量（`--item-element-height`、`--item-offset`、`--item-offset-line`）并刷新 `itemArray` 中各行的 `data`、选中态 `[selected]` 与键盘焦点态 `[focused]`。

---

## 3. 选中模型、键盘导航与拖拽重排

### 3.1 选中状态模型（Selection）
通过宿主 Attribute `selection-mode` 控制（`observedAttributes: ['selection-mode', 'draggable-items', 'line-height']`）：
- `'single'`（默认）：单击行选中该节点并清空旧选中。
- `'multiple'`：
  - 普通单击：仅选中当前行，并更新区间锚点 `anchorId`。
  - `Ctrl / Meta + 单击`：切换当前行的选中状态，保留其他已选项，更新 `anchorId`。
  - `Shift + 单击`：基于当前可见 `list`，选中从 `anchorId` 到当前点击行之间的所有非 `disabled` 节点。
- `'none'`：禁用点击选中，仅保留展开/折叠能力。

### 3.2 IDE 级键盘导航与 WAI-ARIA 无障碍
- `<v-tree>` 默认在首次挂载时补充 `role="tree"` 与 `tabindex="0"`（若宿主未显式设置）；每个 `<v-tree-item>` 维护 `role="treeitem"`、`aria-level`、`aria-selected` 及（非叶子节点）`aria-expanded`。
- 宿主聚焦时监听 `keydown`：

| 按键 | 行为定义 |
| :--- | :--- |
| `ArrowDown` / `ArrowUp` | 在可见 `list` 中向后/向前移动焦点行（跳过 `disabled` 行），若超出可视区域则自动调整 `scrollTop` 跟随 |
| `ArrowRight` | 若焦点行有箭头且 `fold === true`，则展开该节点；若已展开且存在可见子节点，则将焦点移至第一个子节点 |
| `ArrowLeft` | 若焦点行有箭头且 `fold === false`，则折叠该节点；否则若存在 `parentId`，将焦点跳回父节点并滚动可见 |
| `Home` / `End` | 将焦点移至可见 `list` 的首行 / 末行 |
| `Enter` / `Space` | 按当前 `selection-mode` 选中焦点行（`Space` 在 `multiple` 模式下切换选中态），并阻止页面默认滚屏 |

### 3.3 受控拖拽重排意图协议（`draggable-items`）
当 `<v-tree draggable-items>` 开启时，采用**纯受控意图派发模式**（组件自身不篡改外部树结构，确保单向数据流可预测）：
1. 在非 `disabled` 行上使用原生 HTML 拖放事件，拖拽经过目标行时按鼠标在目标行内的纵向相对比例计算落点位置 `DropPosition`：
   - 顶部 `< 25%`：`'before'`（显示行顶部分割高亮线）
   - 中部 `25% ~ 75%`：`'inside'`（整行轮廓高亮，表示成为其子节点）
   - 底部 `> 75%`：`'after'`（显示行底部分割高亮线）
2. 自动拦截非法落点（如拖到自身或自身的子孙节点内部）。
3. 释放鼠标时清除指示样式，并在 `<v-tree>` 上派发可取消的 `item-drop` 事件，由外部业务更新树数据后重新调用 `setTreeData`。

---

## 4. 视觉主题与自定义行模板

### 4.1 明暗双主题令牌接入与安全渲染
- `<v-tree>` 与 `<v-tree-item>` 全面使用 `@itharbors/ui-core` 设计令牌，自动适配 Light / Dark 模式：
  - 容器背景与边框：`var(--ui-color-surface)` / `var(--ui-color-border)`
  - 行悬停与选中：`var(--ui-color-surface-hover)` / `var(--ui-color-surface-selected)`
  - 键盘焦点轮廓：`1px solid var(--ui-color-primary)`
  - 折叠箭头与文字颜色：`var(--ui-color-text-secondary)` / `var(--ui-color-text)`（移除旧版硬编码 `#000`）
- **XSS 安全默认行为**：默认 `updateItem` 一律通过 `$name.textContent = data.name` 写入文本，确保包含 `<`、`>` 的代码符号或用户输入被安全原样展示。

### 4.2 声明式自定义行模板（Declarative Template Cloning）
保留并兼容自定义 `<v-tree-item>` 轻 DOM 模板克隆能力：
- 当 `<v-tree>` 内包含轻 DOM 子节点 `<v-tree-item>...</v-tree-item>` 时，节点池使用 `$template.cloneNode(true)` 创建实例。
- `<v-tree-item>` 在新底座延迟后的 `onInit()` 中检查 `this.children.length > 0`（支持 JS 动态构建后再挂载），命中则添加 `[custom]` 属性隐藏默认 Shadow `<section>`，将 `this.root` 指向轻 DOM，并支持外部通过 `registerUpdateItem` 与 `registerStyle` 定制渲染。

---

## 5. 公共 API 与事件契约汇总

[树容器实现](../../element/tree/source/element-tree.ts)区分用户事件和程序更新。`setSelectedIds`、`clearSelection` 不派发 `selection-changed`。`toggleFold`、`expandTo` 和定位成功的 `scrollToItem` 会把折叠变化写回调用方对象的 `fold`，不派发 `fold-changed`。过滤期间的显式修改在清除过滤后仍然生效。`item-drop` 只报告重排意图。[回归用例](../../element/tree/test/base.spec.js)覆盖选择、过滤和非法落点。

### 5.1 `<v-tree>` HTML Attributes

| Attribute | 类型 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `selection-mode` | `'single' \| 'multiple' \| 'none'` | `'single'` | 节点选中模式 |
| `draggable-items` | `boolean`（布尔属性） | `false` | 属性存在时开启拖拽，字面值 `draggable-items="false"` 和移除属性均关闭拖拽 |
| `line-height` | `number` | `24` | 单行固定像素高度，映射到 `getProperty('lineHeight')` 所读的内部状态 |

### 5.2 `<v-tree>` 公共方法

| 方法签名 | 说明 |
| :--- | :--- |
| `setTreeData<T>(tree: TreeItem<T>[]): void` | 设置嵌套树数据，重建扁平缓存并刷新视图 |
| `getSelectedIds(): string[]` | 获取当前所有已选中节点的 ID 列表 |
| `getSelectedItems<T>(): TreeItem<T>[]` | 获取当前所有已选中的原始业务节点对象列表 |
| `setSelectedIds(ids: string[]): void` | 过滤不存在的 ID。单选取首个有效 ID，none 清空，不派发用户事件。与交互选中不同，调用方应自行排除禁用项 |
| `clearSelection(): void` | 清空所有选中状态 |
| `toggleFold(id: string, fold?: boolean): void` | 折叠或展开指定节点（未传 `fold` 则取反） |
| `expandTo(id: string): boolean` | 自动展开目标节点的所有祖先节点（返回目标是否存在） |
| `scrollToItem(id: string): boolean` | 先检查目标是否存在且未被过滤。失败返回 `false`，不展开祖先、不修改 `fold`。成功时展开祖先并滚动定位，返回 `true` |
| `setFilter<T>(filter: string \| ((item: TreeItem<T>) => boolean) \| null): void` | 按关键字（大小写不敏感匹配 `name`）或谓词函数过滤树，传 `null` 恢复全量 |
| `registerUpdateItem(fn: ($item: TreeItemElement, data: TreeItemRenderData) => void): void` | 注册自定义行 DOM 更新函数 |
| `registerStyle(cssText: string): void` | 向当前 `<v-tree>` 实例注入自定义样式（内部采用 `CSSStyleSheet` 合并至 `adoptedStyleSheets`） |

### 5.3 `<v-tree>` 外部公开事件（宿主派发）

点击箭头时，[内部行](../../element/tree/source/element-item.ts)发出 `change-fold`，树在自己的 Shadow Root 中处理。业务监听 `<v-tree>` 上的 `fold-changed` 获取变更后的节点和折叠状态。

| 事件名 | `event.detail` 类型签名 | 触发时机 |
| :--- | :--- | :--- |
| `selection-changed` | `{ selectedIds: string[], selectedItems: TreeItem[] }` | 用户交互点击/键盘操作引起选中集合变更时触发 |
| `fold-changed` | `{ id: string, item: TreeItem, fold: boolean }` | 用户点击箭头、双击或键盘左右键引起节点折叠/展开时触发（也可用于触发外部懒加载） |
| `item-click` | `{ id: string, item: TreeItem, renderData: TreeItemRenderData, originalEvent: MouseEvent }` | 单击任意非禁用行时触发 |
| `item-dblclick` | `{ id: string, item: TreeItem, renderData: TreeItemRenderData, originalEvent: MouseEvent }` | 双击非禁用行时触发，preventDefault() 可阻止默认折叠切换 |
| `item-contextmenu` | `{ id: string, item: TreeItem, renderData: TreeItemRenderData, originalEvent: MouseEvent }` | 右键点击非禁用行时触发（供外部弹出上下文菜单） |
| `item-drop` | `{ sourceIds: string[], targetId: string, position: 'before' \| 'inside' \| 'after', originalEvent: DragEvent }` | 开启 `draggable-items` 且完成有效拖拽释放时触发 |

### 行内独立动作

给 v-tree 提供轻 DOM 模板 `<v-tree-item><span data-title></span><button type="button" data-action></button></v-tree-item>`。池中的行会被复用，更新时替换处理函数或读取最新行数据，避免每次渲染都注册新监听。

```js
tree.registerUpdateItem((row, item) => {
    row.querySelector('[data-title]').textContent = item.name;
    const button = row.querySelector('[data-action]');
    button.textContent = 'More ' + item.name;
    button.onkeydown = button.ondblclick = event => event.stopPropagation();
    button.onclick = event => {
        event.stopPropagation();
        showActions(item.id);
    };
});
tree.setTreeData(items);
tree.setSelectedIds(selected);
tree.toggleFold(parentId, false);
```

按钮切断行选择、双击折叠和树键盘事件。自定义模板由调用方处理缩进、折叠入口和 Tab 顺序。默认树的箭头、选中与折叠契约仍适用于普通行。可运行验证见[行内动作、分栏和文本回填测试](../../test/compositions-browser.js)。
