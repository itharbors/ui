# 开放样式定制契约与包体控制规范

- **设计状态**：已定稿并已落地实施
- **适用范围**：`@itharbors/ui` 全系子包（`core`、`primitives`、`tree`、`graph` 及后续新增包）

---

## 1. “给 UI 的框” —— 四层开放样式定制契约（Styling Contract）

由于 Web Components 默认启用 Shadow DOM 样式封装，若组件内部样式封闭或写死重度皮肤，上层业务将难以定制外观。为此，全框架所有组件必须严格遵循以下**由轻到重的四层样式开放规范**：

```mermaid
flowchart LR
    Base["极简线框基态 (Wireframe Baseline)"] --> L1["Layer 1: CSS 变量令牌 (--ui-*)"]
    L1 --> L2["Layer 2: 标准 ::part() + 宿主状态属性反射"]
    L2 --> L3["Layer 3: 命名 <slot> 结构替换"]
    L3 --> L4["Layer 4: registerStyle() 实例/类级样式表注入"]
```

### 1.1 极简线框基态原则（Wireframe Baseline）
- 组件内置的 `HTMLStyle` **只负责结构布局与可用性底线**：
  - `box-sizing: border-box`、`display`（`inline-flex` / `flex` / `block`）、对齐、间距基准、光标手势（`cursor`）、文本溢出与键盘无障碍焦点提示。
  - 所有颜色、字号、行高、边框、圆角**必须通过 `--ui-*` 或组件局部 CSS 变量间接引用**，严禁在组件 CSS 中硬编码诸如 `#000`、`box-shadow: 0 8px 24px ...` 等强视觉风格代码。

### 1.2 标准 `part` 解剖暴露（`exportparts` & `::part()`）
每个组件的 Shadow DOM 内部语义节点必须标记标准化的 `part="..."` 属性，使上层业务在普通全局 CSS 中即可直接定制：

```css
/* 上层业务无需穿透 Shadow DOM hack，直接使用标准 CSS 定制任意皮肤 */
v-button::part(base) {
    border-radius: 999px;
    background: linear-gradient(135deg, #6366f1, #8b5cf6);
    border: none;
}
v-button[active]::part(base) {
    transform: scale(0.97);
}
```

**全框架统一 `part` 命名词典**：
- `base`：组件最外层主视觉容器（几乎所有可视组件必含 `part="base"`）
- `control` / `input`：内部原生交互控件或核心框体（如 `<input part="input">`、复选框方框 `part="control"`）
- `label`：主文本标签区域
- `prefix` / `suffix`：前后缀装饰容器
- `popup` / `listbox` / `option`：浮层面板、选项列表与单个选项
- `header` / `body` / `footer`：面板或弹窗的三段式容器
- 若高阶组件内部嵌套了子自定义元素（如 `<v-select>` 内部使用 `<v-popup>`），必须通过 `exportparts` 将关键子部件向上导出。

### 1.3 宿主状态属性反射（Host State Reflection）
为解决外部 CSS 无法感知组件内部交互状态的问题，组件必须将核心交互态同步反射为宿主布尔 HTML Attribute（由 `BaseElement.reflectState(name, active)` 统一驱动）：

| 标准状态属性 | 适用组件 | 触发条件 | 外部选择器示例 |
| :--- | :--- | :--- | :--- |
| `[disabled]` | 全部交互组件 | 组件被禁用 | `v-input[disabled]::part(base)` |
| `[readonly]` | 输入类组件 | 只读不可编辑 | `v-input[readonly]::part(base)` |
| `[focused]` | 按钮、输入、选择、树 | 组件或内部控件获得焦点 | `v-input[focused]::part(base)` |
| `[active]` | 按钮、菜单项 | 指针按下或键盘 `Space/Enter` 按住期间 | `v-button[active]::part(base)` |
| `[checked]` | `checkbox`、`switch`、选项 | 处于勾选/开启状态 | `v-switch[checked]::part(track)` |
| `[indeterminate]` | `checkbox` | 半选状态 | `v-checkbox[indeterminate]::part(control)` |
| `[open]` | `popup`、`select`、`dialog`、`collapse` | 浮层或折叠区处于展开状态 | `v-select[open]::part(arrow)` |
| `[invalid]` | 表单输入类组件 | 校验不通过状态 | `v-input[invalid]::part(base)` |
| `[loading]` | `button`、异步容器 | 处于加载处理中 | `v-button[loading]::part(base)` |
| `[empty]` / `[filled]` | `input`、`select` | 当前值为空 / 非空 | `v-input[filled]::part(clear)` |

### 1.4 终极逃生舱：`registerStyle(cssText)` 样式表注入
当 `::part()` 仍不足以覆盖伪元素或复杂后代选择器时，所有继承自 `BaseElement` 的组件实例均原生支持：
- **实例级注入**：`$el.registerStyle(cssText)` —— 内部通过 `CSSStyleSheet` 追加至 `this.shadowRoot.adoptedStyleSheets = [...baseSheets, instanceSheet]`，完全不影响其他同类型组件实例。
- **类级全局定制**：`ElementClass.registerClassStyle(cssText)` —— 为某一组件类统一追加全局品牌样式表，所有新建与已挂载实例自动生效。

---

## 2. 极致包体控制规范（Bundle Size & Tree-shaking Governance）

采用 **方案 A（基础原语合包 `@itharbors/ui-primitives`）** 时，必须从模块架构上彻底杜绝“引一个按钮、打进整包 20 个组件”的体积膨胀。

### 2.1 三重按需加载与 Tree-shaking 架构

1. **子路径精细导出（Subpath Exports —— 首选推荐）**
   `@itharbors/ui-primitives/package.json` 为每个组件提供独立子路径入口，物理级隔离未使用的组件文件：
   ```json
   {
     "name": "@itharbors/ui-primitives",
     "sideEffects": [
       "./dist/index.js",
       "./dist/*/index.js",
       "./bundle/ui-primitives.esm.js",
       "./bundle/text.esm.js",
       "./bundle/button.esm.js"
     ],
     "exports": {
       ".": {
         "types": "./dist/index.d.ts",
         "import": "./bundle/ui-primitives.esm.js",
         "require": "./dist/index.js",
         "default": "./dist/index.js"
       },
       "./pure": {
         "types": "./dist/pure.d.ts",
         "import": "./bundle/pure.esm.js",
         "require": "./dist/pure.js",
         "default": "./dist/pure.js"
       },
       "./text": {
         "types": "./dist/text/index.d.ts",
         "import": "./bundle/text.esm.js",
         "default": "./dist/text/index.js"
       },
       "./button": {
         "types": "./dist/button/index.d.ts",
         "import": "./bundle/button.esm.js",
         "default": "./dist/button/index.js"
       }
     }
   }
   ```
   - **按需自动注册**：`import '@itharbors/ui-primitives/button'` —— 仅加载并注册 `<v-button>`。
   - **纯类无副作用导入（供打包器 100% Tree-shake 或二次继承换肤）**：
     每个组件目录拆分为 `element.ts`（纯类定义 + `defineXxx()` 函数，**顶层零 `customElements.define` 副作用**）与 `index.ts`（调用 `defineXxx()` 并导出类）。`./pure` 同时提供模块化原生 ESM 输出（`./bundle/pure.esm.js` -> `./bundle/pure/<component>.esm.js`，对 `@itharbors/ui-core` 保持 external 以在 ESM 与打包器下共享唯一的 `BaseElement` / `ShadowCache` 单例，且未被列入 `sideEffects`）与 CJS 输出（`./dist/pure.js`），从 `@itharbors/ui-primitives/pure` 导入任意组件类时，未被引用的组件会被 esbuild / Rollup / Vite / Webpack 100% 物理级摇树剔除。
   - **浏览器原生按组件 ESM 分包**：`element/primitives/scripts/build.js` 同时输出按组件拆分的 `bundle/button.esm.js`、`bundle/input.esm.js` 等单组件 bundle、模块化纯类 `bundle/pure.esm.js` 以及全量 `bundle/ui-primitives.esm.js`。

### 2.2 共享代码下沉与零第三方依赖红线
- **禁止引入外部运行时库**：例如浮层定位（`<v-popup>`）不引入 `@floating-ui/dom`（避免额外增加十余 KB），统一自研紧凑型视口翻转与偏移算法。
- **公共能力沉淀至 `ui-core`**：样式表缓存、状态属性反射、事件派发、挂载期 `AbortSignal` 回收全部复用 `@itharbors/ui-core`，避免在各原子组件内重复编写样板代码。

### 2.3 组件体积预算红线（Minified + Gzipped）

| 模块 / 组件类型 | 体积上限预算（Min + Gzip） | 说明 |
| :--- | :--- | :--- |
| `@itharbors/ui-core`（底座整体） | **<= 3.5 KB** | 所有组件共享一次的基础开销（实测 `3.50 KB`） |
| 排版/容器单组件（`text`, `panel`, `divider`） | **<= 0.8 KB / 个** | 纯结构框与属性映射（其中 `text <= 0.6 KB`） |
| 基础交互单组件（`button`, `checkbox`, `switch`, `input`） | **<= 1.5 KB / 个** | 含键盘/焦点状态机与表单语义（其中 `checkbox <= 1.2 KB`、`switch <= 1.0 KB`） |
| 复合交互单组件（`number`, `popup`, `select`） | **<= 2.5 KB / 个** | 含步进拖拽或视口边缘避障定位算法（其中 `number <= 2.0 KB`、`popup <= 2.0 KB`） |
| `@itharbors/ui-primitives`（Batch 1 全量 10 个组件合计） | **<= 10.0 KB**（不含 `core`） | 即使全量引入也保持超轻量级别（实测 `8.46 KB`；含 `core` 独立包 `11.30 KB`） |
| `@itharbors/ui-tree`（十万级虚拟滚动树引擎） | **<= 7.0 KB**（不含 `core`） | 含扁平化缓存、百万像素高度归一化、四向键盘漫游、过滤与受控拖拽（实测 `6.06 KB`；含 `core` 独立包 `8.93 KB`） |
| `@itharbors/ui-graph`（三层混合节点图核心引擎） | **<= 16.5 KB**（不含 `core`） | 含 Canvas 网格、SVG 正交/曲线/直线连线、几何缓存、邻接边增量更新与 JSON 序列化（实测 `15.24 KB`；含 `core` 独立包 `18.07 KB`） |
| `@itharbors/ui-graph` 内置领域主题包（`flow-chart` / `class-diagram`） | **<= 17.5 KB / <= 18.0 KB**（不含 `core`） | 核心引擎 + 流程图预设（实测 `15.67 KB`）/ UML 类图预设（实测 `16.42 KB`） |

> 所有子包构建脚本（`element/*/scripts/build.js`）在打包 `bundle/*.esm.js` 时统一执行内联 HTML/CSS/SVG 模板压缩与 esbuild 代码压缩，打印各产物 Minified 体积、Gzip 体积（`own` 与 `standalone(+core)`）并强制执行预算红线门禁校验（超限即非零退出阻断 CI）。
