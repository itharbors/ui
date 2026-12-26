# `@itharbors/ui-primitives` 通用 UI 骨架组件规范（Batch 1）

- **设计状态**：现行
- **归属**：primitives
- **源码目标位置**：`element/primitives/source/`
- **关联架构规范**：[开放样式定制契约与包体控制规范](../architecture/styling-contract.md)
- **职责定位**：提供跨业务通用的**无强皮肤绑定 UI 骨架原语集**。组件仅封装语义结构、键盘与指针交互状态机、表单值联动及视口浮层定位，默认采用极简线框基态（Wireframe Baseline），通过标准 `::part()`、宿主状态反射属性、`<slot>` 与 `registerStyle()` 将视觉定制权 100% 开放给上层。

---

## 1. 包结构与按需加载契约

为严格控制业务打包体积，`element/primitives` 必须支持**三类导入粒度**：

1. **单组件子路径按需自动注册（推荐生产使用）**：
   `import '@itharbors/ui-primitives/button'`（仅加载并幂等注册 `<v-button>`）。
2. **纯类无副作用导入（ESM 支持 Tree-shaking 与二次继承换肤）**：
   `import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure'`（模块顶层不执行 `customElements.define`）。
3. **全量便捷入口**：
   `import '@itharbors/ui-primitives'`（一次性注册包内全部已发布原语，适用于快速原型或本地工作台）。

[主入口](../../element/primitives/source/index.ts)执行 `defineAllPrimitives()`。[纯类入口](../../element/primitives/source/pure.ts)还导出 `normalizeNumericValue` 与 `computePopupPosition`。`defineSelect()` 会先注册依赖的 `v-popup`。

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

## 独立行为模块

[包导出表](../../element/primitives/package.json)另提供七个 `@itharbors/ui-primitives/behaviors/<name>` 子路径，分别指向 [behaviors/](../../element/primitives/behaviors) 中的 `.mjs` 与 `.d.mts`。这些模块仅提供 ESM 导入和类型，独立于主入口和 `./pure`，不注册标签。

| 子路径尾段 | 导出 | 释放与刷新 |
| --- | --- | --- |
| `controls` | `bindRovingFocus`、`bindToggle` | 前者返回 `refresh / dispose`，后者返回清理函数 |
| `textarea` | `bindTextarea` | `refresh / dispose` |
| `dialog` | `bindDialog` | `open / close / dispose` |
| `popup` | `bindPopup` | 可调用清理函数，另有 `open / close / refresh / dispose` |
| `form` | `bindField`、`bindForm` | 前者有 `refresh / dispose`，后者有 `dispose` |
| `search` | `bindSearch` | `open / close / refresh / dispose` |
| `split` | `bindSplit` | 返回清理函数 |

示例与焦点边界见[组合规范](../architecture/composition.md#行为模块)。`./jsx` 提供类型，`./custom-elements.json` 提供标签契约。

## 2. Batch 1 组件清单与体积预算

| 子路径 | 标签名 | 类别 | 单组件 Gzip 预算 | 实测 Gzip（不含 `core`） | 核心封装职责 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `./text` | `<v-text>` | 排版原语 | `<= 0.6 KB` | `0.60 KB` | 语义文本色阶、字号层级、等宽代码体、单行截断 |
| `./panel` | `<v-panel>` | 容器原语 | `<= 0.8 KB` | `0.77 KB` | `header / body / footer` 三段式通用框体与边框/内边距骨架 |
| `./divider` | `<v-divider>` | 布局原语 | `<= 0.8 KB` | `0.69 KB` | 水平/垂直分割线与嵌字分割线 |
| `./button` | `<v-button>` | 动作原语 | `<= 1.5 KB` | `1.50 KB` | 鼠标/键盘 `Enter/Space` 激活、禁用/加载态拦截、原生表单提交/重置辅助 |
| `./input` | `<v-input>` | 录入原语 | `<= 1.5 KB` | `1.41 KB` | 单行输入受控/非受控同步、前后缀插槽、一键清空、焦点与校验状态反射 |
| `./number` | `<v-number>` | 录入原语 | `<= 2.0 KB` | `2.00 KB` | 数值解析、`min/max/step/precision` 约束、上下键/按钮步进与横向拖拽微调（Scrub） |
| `./checkbox` | `<v-checkbox>` | 布尔原语 | `<= 1.2 KB` | `0.99 KB` | 勾选、半选（`indeterminate`）、空格切换与关联文本点击 |
| `./switch` | `<v-switch>` | 布尔原语 | `<= 1.0 KB` | `0.87 KB` | 开关轨道/滑块状态机、键盘空格/回车切换、`role="switch"` |
| `./popup` | `<v-popup>` | 浮层底座 | `<= 2.0 KB` | `1.85 KB` | 零依赖锚点定位、Top Layer 层级逃逸（防 `overflow:hidden` 裁切）、视口边缘自动翻转（`flip`）与平移避障（`shift`） |
| `./select` | `<v-select>` | 选择原语 | `<= 2.5 KB` | `2.49 KB` | 基于 `<v-popup>` 的下拉单选框、键盘 `↑/↓/Enter/Esc` 导航、清空与搜索匹配定位 |

> **整包合计实测**：`ui-primitives.esm.js` 全量 10 个组件合计仅 **`8.54 KB gzip`**（远低于 `<= 10.00 KB` 总预算红线；含 `@itharbors/ui-core` 的独立包共 `12.01 KB gzip`）。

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
  - `padding`: `'none' | 'sm' | 'md' | 'lg'`（默认 `'md'`，控制 `part="body"` 内边距；设为 `'none'` 时可作为无内边距的布局容器）
- **Parts**：`base`、`header`（无标题且无 header 插槽内容时自动隐藏）、`body`、`footer`（无 footer 插槽时自动隐藏）
- **Slots**：`header`、默认 `<slot>`（body 内容）、`footer`

标题栏仅在有非空 `title` 或外部节点分配到 `header` 插槽时显示。[插槽判断](../../element/primitives/source/panel/element.ts)忽略模板中用于显示标题的后备元素。[浏览器回归](../../test/browser.e2e.js)覆盖初始空面板、设置和移除标题、添加和移除具名插槽内容，确认空标题栏不占高度。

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
- **交互规范**：默认 `tabindex="0"`，`role="button"`。显式 tabindex（含 -1）优先。禁用、禁用 fieldset 或加载期间强制 -1，全部解除后恢复调用方最新值。移除显式值恢复默认 0；[按钮实现](../../element/primitives/source/button/element.ts)在 `Enter` 按下或 `Space` 松开时触发原生 `click`，同一次激活只需监听 `click`。禁用或加载时拦截点击。粗指针环境由按钮宿主接收触摸命中，base 和普通插槽内容仅供展示。将点击、指针监听和悬停状态绑定到宿主，不在按钮内嵌其他交互控件。

### 3.5 `<v-input>` —— 单行文本输入框

`<v-input>` 和 `<v-number>` 都在编辑时派发 `input`，按 Enter 或失焦时仅为尚未提交的值变化派发一次 `change`。聚焦期间通过属性或 JS 写入不同的值会替换待提交内容，之后按 Enter 或失焦也不会为这次写入派发事件。受控应用在 `input` 中原样回写当前值，仍可正常提交。若在 `change` 中格式化并回填，失焦不会再次提交。详见 [React 绑定验证](../guides/verification.md#react-与移动端验证范围)。

- **Observed Attributes & Properties**：
  - `value`: `string`（同时提供 JS getter/setter `$input.value` 与 Attribute 初始值）
  - `placeholder`、`name`、`maxlength`、`autocomplete`、`aria-label`
  - `type`: `'text' | 'password' | 'search' | 'url' | 'email'`（默认 `'text'`）
  - `disabled`、`readonly`、`clearable`、`invalid`、`required` 为布尔属性
- **表单关联**：支持 ElementInternals 时，宿主 `name` 参与 FormData，原生校验传递到表单，reset 恢复 `value` 属性，禁用 fieldset 也禁用编辑。`invalid` 是业务样式标记。组字中的 Enter 不提交 `change`。`v-input` 和 `v-button` 的 `form` 指向外部表单 ID，由浏览器关联，CEM 将其列为隐式属性，未列入这两个类的 `observedAttributes`。
- **状态反射**：`[disabled]`、`[readonly]`、`[focused]`、`[invalid]`、`[filled]` / `[empty]`
- **公共方法**：`focus()`、`blur()`、`select()`、`clear()`
- **Parts**：`base`、`prefix`、`input`（内部原生 `<input>`）、`clear`（清空按钮）、`suffix`
- **Slots**：`prefix`、`suffix`
- **外部事件（宿主派发）**：
  - `input`: `{ value: string, originalEvent?: Event }`（每次键入或清空时实时触发）
  - `change`: `{ value: string, originalEvent?: Event }`（失焦或回车确认且值变化，或点击清空时触发）
  - `clear`: `{}`（组件挂载且可编辑时，点击清空或调用 `clear()` 都会触发。原来有值时还会依次触发 `input` 和 `change`。只读或禁用时调用无效，值和事件均不变）

### 3.6 `<v-number>` —— 数值与拖拽步进框
- **Observed Attributes & Properties**：
  - `value`: `number | null`（JS `$num.value` 读写 `number | null`；空字符串解析为 `null`）
  - `placeholder`、`min`、`max`、`step`（有限正数，缺省或无效时取 `1`）、`precision`（小数位数，接受 `0` 到 `100` 的整数）
  - `disabled`、`readonly`、`invalid`、`controls`（默认显示步进按钮，`controls="false"`、禁用或只读时隐藏）、`scrub`（布尔属性：开启后按住 `prefix` 插槽区域左右拖拽可连续微调数值，兼顾通用表单与参数面板）
- **数值范围与精度**　未设置有效 `precision` 时，按 `step` 的十进制小数位数取整，包括科学计数法。默认步长下 `1.6` 取 `2`，步长 `1.2e-7` 对应 8 位小数。有效上下限优先于精度。原值达到边界或舍入后越界时保留准确的边界值，例如 `max="0.95" precision="0"` 时输入 `0.94` 得到 `0.95`。
- **拖动与取消**　仅发起拖动的指针可更新数值。移动时值改变会派发 `input`，正常松开时若值有变化再派发 `change`。切换为只读或禁用、移除 `scrub`、卸载组件、收到 `pointercancel` 或丢失指针捕获都会结束拖动，保留最后有效值，取消时不派发 `change`，随后失焦也不补发。
- **状态反射**：`[disabled]`、`[readonly]`、`[focused]`、`[invalid]`、`[scrubbing]`
- **公共方法**：`stepUp()`、`stepDown()`、`focus()`、`blur()`
- **Parts**：`base`、`prefix`、`input`、`stepper`、`step-up`、`step-down`、`suffix`
- **Slots**：`prefix`（如参数名标签 `X`）、`suffix`（如单位 `px`）
- **外部事件**：`input` 与 `change` 的 detail 为 `{ value: number | null, originalEvent?: Event }`。调用 `stepUp()` 或 `stepDown()` 改变值时也会派发这两个事件。直接写 `value` 保持静默。

### 3.7 `<v-checkbox>` 与 `<v-switch>` —— 布尔切换双原语
- **共有 Attributes & Properties**：
  - `checked`: `boolean`（同步 JS `$el.checked` 与宿主 `[checked]` 反射）
  - `disabled`: `boolean`
  - `name`、`value`（默认 `'on'`）
- **`<v-checkbox>` 专有**：`indeterminate: boolean`（从半选态激活时清除 `indeterminate` 并设 `checked = true`）
- **Parts**：
  - `<v-checkbox>`：`base`、`control`（方框）、`indicator`（勾选/半选标记）、`label`
  - `<v-switch>`：`base`、`track`（轨道）、`thumb`（滑块圆点）、`label`
- **Slots**：默认 `<slot>`（右侧说明标签文本）
- **无障碍与键盘**：分别声明 `role="checkbox"` / `role="switch"` 与 `aria-checked`；聚焦按 `Space`（`<v-switch>` 额外支持 `Enter`）切换并派发 `change`（`{ checked: boolean }`）。

支持包裹式标签、同级显式关联和默认插槽文本。每次直接点按控件、点按文字或聚焦后按 Space 只切换一次。应用监听控件的 `change`，读取 `event.detail.checked`。受控回写 `checked` 不再派发事件。不要在标签上再绑定切换逻辑。

```html
<label><v-checkbox name="grid"></v-checkbox> 显示网格</label>
<v-switch id="snap" name="snap"></v-switch>
<label for="snap">吸附到网格</label>
<v-checkbox name="guides">显示参考线</v-checkbox>
```

动态列表可用同级的 `label[for]` 与唯一的 `id`，两种控件均适用。嵌套时，若祖先标签的 `control` 正是当前控件，控件处理点击后会取消这次点击的默认转发，避免浏览器再次激活它。点击仍正常冒泡，祖先监听器可见 `defaultPrevented`。点击标签文字时由浏览器将激活转给控件。默认插槽用于说明文本，不嵌套其他交互控件。

### 3.8 `<v-popup>` —— 零依赖浮层定位底座
移动端有 visualViewport 时按可视范围和偏移定位，监听缩放、滚动与软键盘引发的可视区域变化。
专为下拉框、菜单、气泡提示设计的纯定位骨架（无默认装饰框，视觉框交由消费方或上层定义）：
- **Observed Attributes & Properties**：
  - `open`: `boolean`（控制显示/隐藏并反射 `[open]`）
  - `placement`: `'bottom-start' | 'bottom' | 'bottom-end' | 'top-start' | 'top' | 'top-end' | 'left' | 'right'`（默认 `'bottom-start'`）
  - `distance`: `number`（浮层与锚点主轴间距，默认 `4`）
  - `skidding`: `number`（次轴偏移，默认 `0`）
  - `flip` 默认开启。主轴剩余空间不足且对侧空间更多时翻转，例如 `bottom-start -> top-start`。设 `flip="false"` 关闭。
  - `shift` 默认开启，次轴贴近视口边缘时自动平移。设 `shift="false"` 关闭。
  - `sync-width`: `'none' | 'min' | 'exact'`（浮层宽度是否同步锚点宽度，`<v-select>` 使用 `'min'`）
- **定位结果**：`reposition()` 返回 `PopupPositionResult | null`，实际方向写在内部 `popup` 部件的 `data-placement` 上。
- **锚点绑定**：
  - 默认以 `slot="anchor"` 内的首个子元素作为定位参考锚点；也支持通过 `$popup.anchorElement = externalEl` 编程式指定外部虚拟/DOM 锚点（如右键鼠标坐标虚拟锚点）。
- **层级逃逸（Top Layer）**：
  - 在支持原生 Popover API（`HTMLElement.prototype.showPopover`）的现代浏览器中，浮层容器采用 `popover="manual"` + `position: fixed` 升入浏览器 Top Layer，**彻底免疫任何祖先容器的 `overflow: hidden` 或 `z-index` 层叠上下文限制**；不支持的环境自动降级为 `position: fixed; z-index: 9999`。
- **自动跟随**：在 `open === true` 期间，监听窗口滚动（捕获阶段）、窗口缩放、`visualViewport` 的滚动与缩放。DOM 锚点另由 `ResizeObserver` 监听尺寸，关闭或卸载时解除监听。
- **Parts**：`anchor`、`popup`。可选退出阶段由 [bindPopup 行为](../architecture/composition.md#菜单委托与可选退出过渡) 提供。
- **Slots**：`anchor`（触发锚点）、默认 `<slot>`（浮层内容）

### 3.9 `<v-select>` —— 下拉选择框骨架
内部组合 `<v-popup sync-width="min" exportparts="popup">`。锚点是 `::part(trigger)` 的边框盒，最小宽度跟随该盒，默认距离 4px，位置取整。给宿主设置内边距会让触发器小于外框。要让列表与可见字段对齐，把字段边框和内边距放在 trigger 上，避免覆盖 popup 的 min-width。
- **Observed Attributes & Properties**：
  - `value`: `string`（JS `$select.value` 读写当前选中值）
  - `placeholder`、`disabled`、`clearable`、`invalid`、`open`
  - `placement` 沿用 v-popup 的方向与对齐，默认 bottom-start。
  - JS 选项支持 `description?: string` 或 `render?: () => Node`。描述作为文本显示。render 返回新建的无交互节点，替代列表项内容，触发器与键盘匹配仍使用 label。声明式 option 使用 data-description。
  - `options`: `SelectOption[]`（可通过 `$select.setOptions(list)` 或 `$select.options = list` 传入 `{ value: string, label: string, disabled?: boolean }[]`；若未传 `options` 数组，也支持在轻 DOM 中书写 `<option value="a">A</option>` 在挂载时自动解析）。显式设置 JS 选项后以该数组为准，包括空数组。后续增删轻 DOM 选项不会覆盖它。
- **状态反射**：`[disabled]`、`[focused]`、`[open]`、`[invalid]`、`[filled]` / `[empty]`
- **空值与选中态**　空字符串保留给清空操作。此时显示占位文本，反射 `[empty]`，所有选项均为 `aria-selected="false"`。从非空值选择空值项时只报告值变化 `change`，载荷为 `{ value: '', option: null }`，不会额外派发 `clear`。业务选项请使用非空值。未匹配到选项的非空值按原值显示，保持 `[filled]`。
- **键盘无障碍（WAI-ARIA Combobox / Listbox）**：
  - 内部 `trigger` 是唯一 Tab 停靠点，禁用时 `tabIndex = -1`。宿主 `focus()`、`blur()` 委托给它，外部无需额外设置 `tabindex`。
  - 聚焦按 `ArrowDown / ArrowUp / Enter / Space` 打开下拉层并在非禁用选项间移动高亮项 `[active]`；
  - 展开时 `Enter` 或空格确认并收起。输入单个字符按 `label` 前缀查找首个可用项，展开时移动高亮，关闭时直接选择。
  - `Escape` 或外部 `pointerdown` 收起浮层。选中选项后显式聚焦触发器，点击外部时不抢回焦点。
- **Parts**：`base`、`trigger`、`prefix`、`value`、`clear`、`arrow`、`popup`、`listbox`、`option`、`empty`
- **Slots**：`prefix`、默认 `<slot>`（可选声明式 `<option>`）
- **外部事件**：`change`（`{ value: string, option: SelectOption | null }`）、`open-changed`（`{ open: boolean }`）、`clear`（`{}`）。直接写 `value` 或 `open` 不派发用户事件。`clear()` 在未禁用时派发 `clear`，原值非空时再派发 `change`。

## 字段关联与提交

使用已有输入、选择和开关，配合原生 form、label 和可选的行为模块。无需额外表单容器。浏览器支持表单关联自定义元素时，五个字段都支持 name、form（外部表单 ID）、required、disabled 和禁用 fieldset。没有 ElementInternals 时仍可使用事件和属性，原生表单关联需由宿主补充。通过 form.checkValidity()、reportValidity() 和 FormData 访问校验和提交值。

| 元素 | 提交与必填 | form.reset() 还原值 |
| --- | --- | --- |
| v-input | 字符串，沿用内部原生 input 的 validity | value 属性或空串 |
| v-number | 归一化数值的字符串，null 缺省，0 有效 | value 属性或 null |
| v-checkbox、v-switch | 勾选时提交 value（默认 on），未勾选缺省，required 检查勾选 | 首次挂载的 checked 和复选框 indeterminate |
| v-select | 字符串，空串表示未选择，非空未知 ID 保留 | value 属性，或声明式 selected 选项，或空串 |

重置和程序赋值不派发用户事件。编辑中转为禁用或只读时不补交未确认的变更。选择框使用唯一字符串 value，打开期间更新 options 时按值保留高亮。方向键会将活动项滚入视口，Esc 在选择框内消费。受控场景还须在表单 reset 时同步应用状态。禁用字段不提交，readonly 仅适用于文本与数值，可复制并参与提交。布尔控件忽略组字和长按重复键。数值输入允许空串，input 载荷已按 step 推断的精度或显式 precision 舍入并限制到 min/max，显示在提交时格式化。无效草稿不会产生新的数值，确认时恢复上次提交。需区分非法原串和合法空值时用 `<v-input inputmode="numeric" enterkeyhint="done">` 并自行验证。两种输入都支持 enterkeyhint 和 aria-label。invalid 属性只控制样式。

```js
import { bindForm, bindField } from '@itharbors/ui-primitives/behaviors/form';
const entry = bindForm(form);
const association = bindField(field, { label, description, error });
// 在卸载时调用 association.dispose() 和 entry.dispose()
```

bindField 接收挂载后的字段和可见节点，为 label 建立 for 关联，把说明与非空且未隐藏的错误关联到实际焦点，错误区域默认 role=alert。动态更新文本或 hidden 自动刷新，也可调用 refresh()。业务错误由应用决定，不能替代提交校验。bindForm 只为关联的 v-input、v-number 加入 Enter 提交。组字、重复键和 preventDefault() 均跳过。有显式提交按钮时按 form.elements 顺序激活首个原生 submit 或 v-button[type=submit]，保留 click 取消与禁用语义。无此按钮时仅为单个输入请求提交。原生控件沿用浏览器默认提交。统一从 form 的 submit 处理保存，勿同时在 change 中保存同一次提交。
