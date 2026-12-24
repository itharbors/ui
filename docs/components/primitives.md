# `@itharbors/ui-primitives` 通用 UI 骨架组件规范（Batch 1）

- **设计状态**：已定稿并已落地实施
- **源码目标位置**：`element/primitives/source/`
- **关联架构规范**：[开放样式定制契约与包体控制规范](../architecture/styling-contract.md)
- **职责定位**：提供跨业务通用的**无强皮肤绑定 UI 骨架原语集**。组件仅封装语义结构、键盘与指针交互状态机、表单值联动及视口浮层定位，默认采用极简线框基态（Wireframe Baseline），通过标准 `::part()`、宿主状态反射属性、`<slot>` 与 `registerStyle()` 将视觉定制权 100% 开放给上层。

---

## 1. 包结构与按需加载契约

为严格控制业务打包体积，`element/primitives` 必须支持**三类导入粒度**：

1. **单组件子路径按需自动注册（推荐生产使用）**：
   `import '@itharbors/ui-primitives/button'`（仅加载并幂等注册 `<v-button>`）。
2. **纯类无副作用导入（100% Tree-shakeable & 支持二次继承换肤）**：
   `import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure'`（模块顶层不执行 `customElements.define`）。
3. **全量便捷入口**：
   `import '@itharbors/ui-primitives'`（一次性注册包内全部已发布原语，适用于快速原型或本地工作台）。

目录组织规范：
```text
element/primitives/source/
├── text/            # element.ts (纯类 + defineText) + index.ts (自动注册导出)
├── panel/
├── divider/
├── button/
├── input/
├── number/
├── checkbox/
├── switch/
├── popup/
├── select/
├── pure.ts          # 汇总导出所有 Element 类与 define* 函数（无副作用）
└── index.ts         # 调用所有 define* 并汇总导出
```

---

## 2. Batch 1 组件清单与体积预算

| 子路径 | 标签名 | 类别 | 单组件 Gzip 预算 | 实测 Gzip（不含 `core`） | 核心封装职责 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `./text` | `<v-text>` | 排版原语 | `<= 0.8 KB` | `0.60 KB` | 语义文本色阶、字号层级、等宽代码体、单行/多行截断骨架 |
| `./panel` | `<v-panel>` | 容器原语 | `<= 0.8 KB` | `0.78 KB` | `header / body / footer` 三段式通用框体与边框/内边距骨架 |
| `./divider` | `<v-divider>` | 布局原语 | `<= 0.8 KB` | `0.69 KB` | 水平/垂直分割线与嵌字分割线 |
| `./button` | `<v-button>` | 动作原语 | `<= 1.5 KB` | `1.50 KB` | 鼠标/键盘 `Enter/Space` 激活、禁用/加载态拦截、原生表单提交/重置辅助 |
| `./input` | `<v-input>` | 录入原语 | `<= 1.5 KB` | `1.49 KB` | 单行输入受控/非受控同步、前后缀插槽、一键清空、焦点与校验状态反射 |
| `./number` | `<v-number>` | 录入原语 | `<= 2.0 KB` | `2.00 KB` | 数值解析、`min/max/step/precision` 约束、上下键/按钮步进与横向拖拽微调（Scrub） |
| `./checkbox` | `<v-checkbox>` | 布尔原语 | `<= 1.2 KB` | `1.10 KB` | 勾选、半选（`indeterminate`）、空格切换与关联文本点击 |
| `./switch` | `<v-switch>` | 布尔原语 | `<= 1.0 KB` | `0.99 KB` | 开关轨道/滑块状态机、键盘空格/回车切换、`role="switch"` |
| `./popup` | `<v-popup>` | 浮层底座 | `<= 2.0 KB` | `1.85 KB` | 零依赖锚点定位、Top Layer 层级逃逸（防 `overflow:hidden` 裁切）、视口边缘自动翻转（`flip`）与平移避障（`shift`） |
| `./select` | `<v-select>` | 选择原语 | `<= 2.5 KB` | `2.49 KB` | 基于 `<v-popup>` 的下拉单选框、键盘 `↑/↓/Enter/Esc` 导航、清空与搜索匹配定位 |

> **整包合计实测**：`ui-primitives.esm.js` 全量 10 个组件合计仅 **`8.65 KB gzip`**（远低于 `<= 10.00 KB` 总预算红线；含 `@itharbors/ui-core` `3.50 KB gzip` 全量独立包共 `11.44 KB gzip`）。

---

## 3. 各组件详细接口、解剖结构（`part` / `slot`）与事件契约

### 3.1 `<v-text>` —— 通用文本排版框
- **Observed Attributes**：
  - `type`: `'default' | 'secondary' | 'primary' | 'success' | 'warn' | 'danger'`（映射对应 `--ui-color-*` 文本色）
  - `size`: `'sm' | 'md' | 'lg'`（默认 `'md'`，引用 `--ui-font-size`）
  - `weight`: `'normal' | 'medium' | 'bold'`
  - `code`: 布尔属性，启用等宽字体与极简代码底纹框
  - `truncate`: 布尔属性，启用单行溢出省略号（`text-overflow: ellipsis`）
  - `disabled`: 布尔属性，降低不透明度并反射 `[disabled]`
- **Parts**：`base`（内部包裹容器 `<span>`）
- **Slots**：默认匿名 `<slot>`

### 3.2 `<v-panel>` —— 通用结构容器框（Box / Panel）
- **Observed Attributes**：
  - `title`: `string`（可选快捷标题；若同时提供了 `slot="header"` 则以插槽为准）
  - `bordered`: 布尔属性（存在时渲染 `1px solid var(--ui-color-border)` 线框）
  - `padding`: `'none' | 'sm' | 'md' | 'lg'`（默认 `'md'`，控制 `part="body"` 内边距；设为 `'none'` 时可作为纯粹无边距的 `<v-box>` 弹性/网格布局容器）
- **Parts**：`base`、`header`（无标题且无 header 插槽时自动隐藏）、`body`、`footer`（无 footer 插槽时自动隐藏）
- **Slots**：`header`、默认 `<slot>`（body 内容）、`footer`

### 3.3 `<v-divider>` —— 分割线
- **Observed Attributes**：
  - `orientation`: `'horizontal' | 'vertical'`（默认 `'horizontal'`，设置 `role="separator"` 与 `aria-orientation`）
  - `dashed`: 布尔属性，切换虚线线框
- **Parts**：`base`、`line-start`、`label`、`line-end`
- **Slots**：默认 `<slot>`（有内容时渲染为中间/侧边嵌字分割线，无内容时隐藏 `label`）

### 3.4 `<v-button>` —— 按钮骨架
- **Observed Attributes**：
  - `color`: `'default' | 'primary' | 'success' | 'warn' | 'danger'`
  - `variant`: `'solid' | 'hollow' | 'ghost'`（默认 `'hollow'` 线框态，契合极简骨架风格）
  - `size`: `'sm' | 'md' | 'lg'`
  - `disabled` / `loading`: 布尔属性（处于任一状态时拦截点击与键盘激活事件）
  - `type`: `'button' | 'submit' | 'reset'`（默认 `'button'`；支持祖先表单及 form 属性指定的表单。提交与重置延迟至下一任务，点击被取消时不执行。禁用 fieldset 同步阻止激活，组字与长按重复键不触发点击）
- **状态反射**：`[disabled]`、`[loading]`、`[focused]`、`[active]`
- **Parts**：`base`、`prefix`、`label`、`suffix`、`spinner`
- **Slots**：`prefix`、默认 `<slot>`、`suffix`
- **交互规范**：默认 `tabindex="0"`，`role="button"`；按下 `Enter` 或 `Space` 等效触发点击并同步 `[active]` 视觉态。

### 3.5 `<v-input>` —— 单行文本输入框
- **Observed Attributes & Properties**：
  - `value`: `string`（同时提供 JS getter/setter `$input.value` 与 Attribute 初始值）
  - `placeholder`、`name`、`maxlength`、`autocomplete`、`aria-label`、`required`（布尔）
- 支持 ElementInternals 的浏览器使用表单关联。可用 form 属性指定外部表单 ID。宿主 name 参与 FormData，原生校验传递到表单，reset 恢复 value 属性，禁用 fieldset 也禁用编辑。invalid 保留为业务样式标记。输入法组字中的 Enter 不提交 change。
  - `type`: `'text' | 'password' | 'search' | 'url' | 'email'`（默认 `'text'`）
  - `disabled`、`readonly`、`clearable`、`invalid`: 布尔属性
- **状态反射**：`[disabled]`、`[readonly]`、`[focused]`、`[invalid]`、`[filled]` / `[empty]`
- **公共方法**：`focus()`、`blur()`、`select()`、`clear()`
- **Parts**：`base`、`prefix`、`input`（内部原生 `<input>`）、`clear`（清空按钮）、`suffix`
- **Slots**：`prefix`、`suffix`
- **外部事件（宿主派发）**：
  - `input`: `{ value: string, originalEvent?: Event }`（每次键入或清空时实时触发）
  - `change`: `{ value: string, originalEvent?: Event }`（失焦或回车确认且值变化，或点击清空时触发）
  - `clear`: `{}`（点击清空按钮时触发）

### 3.6 `<v-number>` —— 数值与拖拽步进框
- **Observed Attributes & Properties**：
  - `value`: `number | null`（JS `$num.value` 读写 `number | null`；空字符串解析为 `null`）
  - `min`、`max`、`step`（默认 `1`）、`precision`（小数保留位数）
  - `disabled`、`readonly`、`invalid`、`controls`（是否显示右侧上下步进按钮，默认开启）、`scrub`（布尔属性：开启后按住 `prefix` 插槽区域左右拖拽可连续微调数值，兼顾通用表单与参数面板）
- **状态反射**：`[disabled]`、`[readonly]`、`[focused]`、`[invalid]`、`[scrubbing]`
- **公共方法**：`stepUp()`、`stepDown()`、`focus()`、`blur()`
- **Parts**：`base`、`prefix`、`input`、`stepper`、`step-up`、`step-down`、`suffix`
- **Slots**：`prefix`（如参数名标签 `X`）、`suffix`（如单位 `px`）
- **外部事件**：`input`（`{ value: number | null }`）、`change`（`{ value: number | null }`）

### 3.7 `<v-checkbox>` 与 `<v-switch>` —— 布尔切换双原语
- **共有 Attributes & Properties**：
  - `checked`: `boolean`（同步 JS `$el.checked` 与宿主 `[checked]` 反射）
  - `disabled`: `boolean`
  - `name`、`value`（默认 `'on'`）
- **`<v-checkbox>` 专有**：`indeterminate: boolean`（半选态，用户点击后自动清除 `indeterminate` 并切换 `checked`）
- **Parts**：
  - `<v-checkbox>`：`base`、`control`（方框）、`indicator`（勾选/半选标记）、`label`
  - `<v-switch>`：`base`、`track`（轨道）、`thumb`（滑块圆点）、`label`
- **Slots**：默认 `<slot>`（右侧说明标签文本）
- **无障碍与键盘**：分别声明 `role="checkbox"` / `role="switch"` 与 `aria-checked`；聚焦按 `Space`（`<v-switch>` 额外支持 `Enter`）切换并派发 `change`（`{ checked: boolean }`）。

### 3.8 `<v-popup>` —— 零依赖浮层定位底座
移动端有 visualViewport 时按可视范围和偏移定位，监听缩放、滚动与软键盘引发的可视区域变化。
专为下拉框、菜单、气泡提示设计的纯定位骨架（无默认装饰框，视觉框交由消费方或上层定义）：
- **Observed Attributes & Properties**：
  - `open`: `boolean`（控制显示/隐藏并反射 `[open]`）
  - `placement`: `'bottom-start' | 'bottom' | 'bottom-end' | 'top-start' | 'top' | 'top-end' | 'left' | 'right'`（默认 `'bottom-start'`）
  - `distance`: `number`（浮层与锚点主轴间距，默认 `4`）
  - `skidding`: `number`（次轴偏移，默认 `0`）
  - `flip`: `boolean`（默认开启：视口剩余空间不足时自动翻转至对侧，如 `bottom-start -> top-start`）
  - `shift`: `boolean`（默认开启：次轴贴近视口边缘时自动平移防裁切）
  - `sync-width`: `'none' | 'min' | 'exact'`（浮层宽度是否同步锚点宽度，`<v-select>` 使用 `'min'`）
- **锚点绑定**：
  - 默认以 `slot="anchor"` 内的首个子元素作为定位参考锚点；也支持通过 `$popup.anchorElement = externalEl` 编程式指定外部虚拟/DOM 锚点（如右键鼠标坐标虚拟锚点）。
- **层级逃逸（Top Layer）**：
  - 在支持原生 Popover API（`HTMLElement.prototype.showPopover`）的现代浏览器中，浮层容器采用 `popover="manual"` + `position: fixed` 升入浏览器 Top Layer，**彻底免疫任何祖先容器的 `overflow: hidden` 或 `z-index` 层叠上下文限制**；不支持的环境自动降级为 `position: fixed; z-index: 9999`。
- **自动跟随**：在 `open === true` 期间，监听祖先滚动（`scroll` capture）与窗口/锚点 `ResizeObserver`（均由 `mountSignal / disposer` 托管，关闭即解绑）实时重算坐标 `reposition()`。
- **Parts**：`anchor`、`popup`
- **Slots**：`anchor`（触发锚点）、默认 `<slot>`（浮层内容）

### 3.9 `<v-select>` —— 下拉选择框骨架
内部组合 `<v-popup sync-width="min" exportparts="popup">` 构建：
- **Observed Attributes & Properties**：
  - `value`: `string`（JS `$select.value` 读写当前选中值）
  - `placeholder`、`disabled`、`clearable`、`invalid`、`open`
  - `placement` 沿用 v-popup 的方向与对齐，默认 bottom-start。
  - JS 选项支持 `description?: string` 或 `render?: () => Node`。描述作为文本显示。render 返回新建的无交互节点，替代列表项内容，触发器与键盘匹配仍使用 label。声明式 option 使用 data-description。
  - `options`: `SelectOption[]`（可通过 `$select.setOptions(list)` 或 `$select.options = list` 传入 `{ value: string, label: string, disabled?: boolean }[]`；若未传 `options` 数组，也支持在轻 DOM 中书写 `<option value="a">A</option>` 在挂载时自动解析）
- **状态反射**：`[disabled]`、`[focused]`、`[open]`、`[invalid]`、`[filled]` / `[empty]`
- **键盘无障碍（WAI-ARIA Combobox / Listbox）**：
  - 聚焦按 `ArrowDown / ArrowUp / Enter / Space` 打开下拉层并在非禁用选项间移动高亮项 `[active]`；
  - `Enter` 确认选中当前高亮项并收起；
  - `Escape` 或点击组件外部自动收起浮层并将焦点归还触发框。
- **Parts**：`base`、`trigger`、`prefix`、`value`、`clear`、`arrow`、`popup`、`listbox`、`option`、`empty`
- **Slots**：`prefix`、默认 `<slot>`（可选声明式 `<option>`）
- **外部事件**：`change`（`{ value: string, option: SelectOption | null }`）、`open-changed`（`{ open: boolean }`）、`clear`（`{}`）
