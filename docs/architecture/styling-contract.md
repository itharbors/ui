# 开放样式定制契约与包体控制规范

- **设计状态**：现行
- **归属**：themes 与各包构建脚本
- **适用范围**：浏览器运行时子包 `core`、`primitives`、`themes`、`tree` 和 `graph`。Node CLI 不参与浏览器 Gzip 门禁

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
| `[focused]` | 按钮、输入、选择、树的焦点行 | 组件或内部控件获得焦点 | `v-input[focused]::part(base)` |
| `[active]` | 按钮、菜单项 | 指针按下或键盘 `Space/Enter` 按住期间 | `v-button[active]::part(base)` |
| `[checked]` | `checkbox`、`switch`、选项 | 处于勾选/开启状态 | `v-switch[checked]::part(track)` |
| `[indeterminate]` | `checkbox` | 半选状态 | `v-checkbox[indeterminate]::part(control)` |
| `[open]` | `popup`、`select` | 浮层或折叠区处于展开状态 | `v-select[open]::part(arrow)` |
| `[invalid]` | 表单输入类组件 | 校验不通过状态 | `v-input[invalid]::part(base)` |
| `[loading]` | `button`、异步容器 | 处于加载处理中 | `v-button[loading]::part(base)` |
| `[empty]` / `[filled]` | `input`、`select` | 当前值为空 / 非空。`v-select` 以空字符串表示清空，即使存在空值选项也显示占位文本。非空值找不到选项时仍为 `[filled]` | `v-input[filled]::part(clear)` |

### 1.4 终极逃生舱：`registerStyle(cssText)` 样式表注入
当 `::part()` 仍不足以覆盖伪元素或复杂后代选择器时，所有继承自 `BaseElement` 的组件实例均原生支持：
- **实例级注入**：`$el.registerStyle(cssText)` —— 内部通过 `CSSStyleSheet` 追加至 `this.shadowRoot.adoptedStyleSheets = [...baseSheets, instanceSheet]`，完全不影响其他同类型组件实例。
- **类级全局定制**：`ElementClass.registerClassStyle(cssText)` —— 为某一组件类统一追加全局品牌样式表，所有新建与已挂载实例自动生效。

### 1.5 三级 `@layer` 级联架构、静态零 FOUC 令牌与可插拔纯 CSS 主题包（`@itharbors/ui-themes`）
1. **严格的三级 CSS Cascade Layer 优先级契约（`ui-base < ui-themes < 业务无层 CSS`）**：
   - `@itharbors/ui-core`（`THEME_CSS` 与静态 `theme.css`）及 `@itharbors/ui-themes` 各样式表顶部统一声明 `@layer ui-base, ui-themes;`：
     - **底层基线 `@layer ui-base`**：承载 `@itharbors/ui-core` 的线框默认令牌（`:root, [data-ui-theme="light"]` 与 `[data-ui-theme="dark"]`）；
     - **中层可插拔皮肤 `@layer ui-themes.<skin>`**：承载 `@itharbors/ui-themes` 的皮肤令牌与 `::part()` 规则。无论 `theme.css` 先加载还是 `ensureThemeInjected()` 在皮肤加载后动态注入，`:root` 与任意局部嵌套暗色/皮肤容器（如 `<div data-ui-theme="dark" data-ui-skin="ide">`）自身均稳定由 `ui-themes.*` 覆盖 `ui-base`，绝不发生级联反转；
     - **顶层业务无层 CSS（Unlayered Author CSS）**：业务方直接编写的常规 `:root { ... }`、容器令牌覆盖或 `v-button::part(base)` 规则无需 `!important` 即可自然覆盖 `ui-themes` 与 `ui-base`。
2. **防 SSR / 静态页 FOUC 静态令牌导出（`@itharbors/ui-core/theme.css`）**：
   - 除运行时 `registerElement()` 自动调用 `ensureThemeInjected()` 外，`@itharbors/ui-core` 在构建期从同一 `THEME_CSS` 额外生成压缩静态文件 `bundle/theme.css`（`0.43 KB gzip`，保持 `ui-core.esm.js` `3.49 KB <= 3.50 KB gzip`），可通过 `<link rel="stylesheet">` 或 `import '@itharbors/ui-core/theme.css'` 在 `<head>` 预加载以彻底消除首屏闪烁。
3. **可插拔纯 CSS `@layer` 主题包（`@itharbors/ui-themes`，零外部运行时依赖，零 Shadow DOM hack）**：
   - 完全基于上述 **Layer 1（`--ui-*` 变量）+ Layer 2（标准 `::part()` + 宿主状态属性）** 构建，封装在 `@layer ui-themes.<skin>` 中：
     - `modern.css`：柔和圆角胶囊、靛紫渐变与弥散焦点光晕风（覆盖全部 10 个 primitives + `<v-tree>` + `<v-graph>`）；
     - `cyber.css`：零圆角硬朗极客终端、等宽字体与荧光绿矩阵风；
     - `ide.css`（编辑器旗舰皮肤）：高密度 Web IDE / Property Inspector 工作台皮肤（`22px` 紧凑控件、`3px` 微圆角、`1px` 精准内嵌焦点环、`<v-number>` 参数前缀徽标与 `tabular-nums` 等宽数字对齐、紧凑大纲树与节点图检查器质感）。
   - [公开辅助函数](../../element/themes/source/index.ts)包括 `setSkin`、`getSkin` 与 `isValidSkin`。`setSkin(null, target)` 移除指定容器的皮肤属性，默认作用于文档根。
   - [独立布局样式](../../element/themes/source/layout.css)由 `@itharbors/ui-themes/layout.css` 导出。`.ui-row`、`.ui-stack` 和 `.ui-grid` 配合 `data-ui-density` 控制局部间距，见[布局与局部密度](./composition.md#布局与局部密度)。
   - **两种零侵入接入方式**：
     - **用法 ①（单主题直引即默认生效）**：直接引入 `@itharbors/ui-themes/ide.css`（内部使用 `:where(:root:not([data-ui-skin]), [data-ui-skin="ide"])`），无需在 HTML 上挂载任何属性即可在 `:root` 全局生效，且天然适配全局或局部 `data-ui-theme="light|dark"`；
     - **用法 ②（多皮肤同页实时切换）**：引入聚合包 `@itharbors/ui-themes/skins.css`，配合 `setSkin('wireframe' | 'modern' | 'cyber' | 'ide')`（或直接修改 `<html data-ui-skin="...">` / 局部容器 `<div data-ui-skin="ide">`）动态切换皮肤。

---

## 2. 极致包体控制规范（Bundle Size & Tree-shaking Governance）

采用 **方案 A（基础原语合包 `@itharbors/ui-primitives`）** 时，必须从模块架构上彻底杜绝“引一个按钮、打进整包 20 个组件”的体积膨胀。

### 2.1 三重按需加载与 Tree-shaking 架构

1. **子路径精细导出（Subpath Exports —— 首选推荐）**
   以下仅摘录 text、button 等部分入口，完整映射见[包清单](../../element/primitives/package.json)。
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
     每个组件目录拆分为 `element.ts`（纯类定义 + `defineXxx()` 函数，**顶层零 `customElements.define` 副作用**）与 `index.ts`（调用 `defineXxx()` 并导出类）。`./pure` 同时提供模块化原生 ESM 输出（`./bundle/pure.esm.js` -> `./bundle/pure/<component>.esm.js`，对 `@itharbors/ui-core` 保持 external 以在 ESM 与打包器下共享唯一的 `BaseElement` / `ShadowCache` 单例，且未被列入 `sideEffects`）与 CJS 输出（`./dist/pure.js`），ESM 打包时可移除未引用组件，实际结果取决于打包器和配置。
   - **独立 ESM 行为子路径**：`./behaviors/*` 在主入口之外单独导入。见[导出与清理契约](../components/primitives.md#独立行为模块)。
   - **浏览器原生按组件 ESM 分包**：`element/primitives/scripts/build.js` 同时输出按组件拆分的 `bundle/button.esm.js`、`bundle/input.esm.js` 等单组件 bundle、模块化纯类 `bundle/pure.esm.js` 以及全量 `bundle/ui-primitives.esm.js`。

### 2.2 共享代码下沉与零第三方依赖红线
- **禁止引入外部运行时库**：例如浮层定位（`<v-popup>`）不引入 `@floating-ui/dom`（避免额外增加十余 KB），统一自研紧凑型视口翻转与偏移算法。
- **公共能力沉淀至 `ui-core`**：样式表缓存、状态属性反射、事件派发、挂载期 `AbortSignal` 回收全部复用 `@itharbors/ui-core`，避免在各原子组件内重复编写样板代码。

### 2.3 组件体积预算红线（Minified + Gzipped）

| 模块 / 组件类型 | 体积上限预算（Min + Gzip） | 说明 |
| :--- | :--- | :--- |
| `@itharbors/ui-core`（底座 JS） | **<= 3.5 KB** | 所有组件共享一次的基础开销（实测 `3.49 KB`；静态 `theme.css` `0.43 KB`） |
| `@itharbors/ui-themes`（主题辅助 ESM） | **<= 1.5 KB** | `ui-themes.esm.js` 实测 `0.59 KB`；纯 CSS：`modern` `1.06 KB`、`cyber` `0.93 KB`、`ide` `1.27 KB`、`skins` `2.32 KB` |
| 排版/容器单组件（`text`, `panel`, `divider`） | **<= 0.8 KB / 个** | 纯结构框与属性映射（其中 `text <= 0.6 KB`） |
| 基础交互单组件（`button`, `checkbox`, `switch`, `input`） | **<= 1.5 KB / 个** | 含键盘/焦点状态机与表单语义（其中 `checkbox <= 1.2 KB`、`switch <= 1.0 KB`） |
| 复合交互单组件（`number`, `popup`, `select`） | **<= 2.5 KB / 个** | 含步进拖拽或视口边缘避障定位算法（其中 `number <= 2.0 KB`、`popup <= 2.0 KB`） |
| `@itharbors/ui-core/form`（按需独立入口） | **<= 1.50 KB**（不含基础入口） | 实测 1120 B。另测全量原语含表单层、不含基础入口共 9390 B，沿用 10 KB 上限 |
| `@itharbors/ui-primitives`（Batch 1 全量 10 个组件合计） | **<= 10.0 KB**（不含 `core`） | 即使全量引入也保持超轻量级别（实测 `8.55 KB`；含 `core` 独立包 `11.96 KB`） |
| `@itharbors/ui-tree`（十万级虚拟滚动树引擎） | **<= 7.0 KB**（不含 `core`） | 含扁平化缓存、百万像素高度归一化、四向键盘漫游、过滤与受控拖拽（实测 `6.08 KB`；含 `core` 独立包 `8.95 KB`） |
| `@itharbors/ui-graph`（三层混合节点图核心引擎） | **<= 16.5 KB**（不含 `core`） | 含 Canvas 网格、SVG 正交/曲线/直线连线、几何缓存、邻接边增量更新与 JSON 序列化（实测 `15.31 KB`；含 `core` 独立包 `18.14 KB`） |
| `@itharbors/ui-graph` 内置领域主题包（`flow-chart` / `class-diagram`） | **<= 17.5 KB / <= 18.0 KB**（不含 `core`） | 核心引擎 + 流程图预设（实测 `15.74 KB`）/ UML 类图预设（实测 `16.49 KB`） |

> 预算按浏览器 ESM 入口的压缩后 Gzip 字节执行。core 和 themes 各考核自身 JS，静态 CSS 不计入对应 JS 门禁。primitives、tree、graph 扣除 core，另报告独立包体积。原语的 select 还扣除 popup。Graph 预设预算针对独立 `*.esm.js`，共享注册表的 `*.preset.js` 单独生成。参见[原语构建](../../element/primitives/scripts/build.js)、[主题构建](../../element/themes/scripts/build.js)和[图构建](../../element/graph/scripts/build.js)。
