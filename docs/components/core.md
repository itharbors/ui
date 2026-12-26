# `@itharbors/ui-core` 底座设计规范

- **设计状态**：现行
- **归属**：core
- **源码目标位置**：`element/core/source/`
- **职责定位**：零外部运行时依赖的 Web Components 微内核底座，为上层所有组件提供**静态/动态 Shadow DOM 样式与模板缓存池**、**符合 W3C 规范的生命周期与自动资源回收**、**双通道响应式状态与帧合并渲染调度（`DataManager`）**，以及 **SSR 安全的明暗双主题设计令牌（Design Tokens）**。

---

## 1. 核心设计约束

1. **100% 零第三方运行时依赖**：仅依赖浏览器标准 Custom Elements v1、Shadow DOM、Constructable Stylesheets 与 TypeScript 类型系统。
2. **模块导入零 DOM 副作用（SSR / 单测安全）**：`import '@itharbors/ui-core'` 在无 `window` / `document` 的 Node.js 环境下不得抛错，所有全局样式注入与元素注册均推迟到浏览器调用期执行。
3. **兼容渐进升级**：保持现有 `defaultData`、`getProperty / setProperty`、`HTMLTemplate / HTMLStyle`、`style.solid / hollow / line` 等核心接口向后兼容，同时提供新一代高性能能力。

---

## 2. 核心类架构

```mermaid
classDiagram
    class HTMLElement
    class BaseElement {
        +DataManager data
        +ShadowRoot shadowRoot
        #boolean DEBUG
        #AbortSignal mountSignal
        +observedAttributes()$ string[]
        #HTMLTemplate() string
        #HTMLStyle() string
        +defaultData() Record
        #createDefaultData() Record
        +getProperty(key)
        +setProperty(key, value)
        +registerClassStyle(cssText)$ void
        +registerStyle(cssText) void
        +requestRender() void
        +deepQuerySelector(selector)
        +deepQueryInternalSelectorAll(selector)
        +dispatch(eventName, options)
        #reflectState(name, active) void
        #applyShadowContent(template, style, cacheKey?) void
        #addDisposer(fn) void
        #onInit() void
        #onMounted(signal) void
        #onRender(changedProps) void
        #onRemoved() void
    }
    class DataManager {
        +Record stash
        +getProperty(key)
        +setProperty(key, value)
        +touchProperty(key)
        +addPropertyListener(key, fn)
        +removePropertyListener(key, fn)
        +emitProperty(key, value, legacy)
        +getAttribute(key)
        +setAttribute(key, value)
        +removeAttribute(key)
        +touchAttribute(key)
        +addAttributeListener(key, fn)
        +removeAttributeListener(key, fn)
        +emitAttribute(key, value, legacy)
    }
    class ShadowCache {
        <<exported>>
        +applyStatic(ctor, shadowRoot, templateStr, styleStr)
        +applyDynamic(cacheKey, shadowRoot, templateStr, styleStr)
        +clearDynamicCache()
    }

    HTMLElement <|-- BaseElement
    BaseElement *-- DataManager : "1 对 1 持有"
    BaseElement ..> ShadowCache : "共享 CSSStyleSheet 与 Template"
```

---

## 3. 模板与样式缓存池（`ShadowCache`）

为解决大规模实例化（如数百个 `<v-graph-node>` 或虚拟列表池 `<v-tree-item>`）时重复解析 HTML 与 CSS 字符串的性能开销，底座采用两级缓存机制：

### 3.1 静态组件级缓存（默认）
以子类构造函数（`this.constructor`）为键，在 `WeakMap<Function, CachedShadowAsset>` 中缓存：
1. **样式共享（Constructable Stylesheets）**：
   - 若环境支持 `CSSStyleSheet` 与 `shadowRoot.adoptedStyleSheets`，首次挂载该组件类时创建单个 `CSSStyleSheet` 并执行 `sheet.replaceSync(this.HTMLStyle)`；同类的所有实例直接赋值 `this.shadowRoot.adoptedStyleSheets = [sheet]`，实现浏览器级零拷贝样式共享。
   - 若运行于不支持 `adoptedStyleSheets` 的测试桩环境，自动降级为 `<style>` 节点注入。
2. **DOM 模板预解析**：
   - 首次挂载时创建离屏 `HTMLTemplateElement` 解析一次 `this.HTMLTemplate`；所有实例通过 `templateEl.content.cloneNode(true)` 挂载初始 Shadow DOM 子树。

### 3.2 动态模板换肤接口（`applyShadowContent`）
针对运行时需要按动态类型切换内部结构与样式的组件（例如 `<v-graph-node>` 根据 `(graphType, nodeType)` 渲染不同节点外观），`BaseElement` 提供受保护方法：

```ts
protected applyShadowContent(template: string, style: string, cacheKey?: string): void
```
- 当提供 `cacheKey`（如 `"flow-chart:node"`）时，底座在全局 `Map<string, CachedShadowAsset>` 中缓存该键对应的 `CSSStyleSheet` 与 `HTMLTemplateElement`（若传入的 `template/style` 内容更新则自动刷新对应缓存项）。
- 执行时更新 `this.shadowRoot.adoptedStyleSheets` 并替换 `shadowRoot` 子节点，避免拼装 `<style>` 字符串。

### 3.3 开放样式定制注入与状态反射（`registerStyle` & `reflectState`）
为支撑全框架 **[开放样式定制契约](../architecture/styling-contract.md)**，`BaseElement` 内置统一的样式扩展与宿主状态反射原语：
1. **实例级自定义样式表 `public registerStyle(cssText: string): void`**：
   - 实例保留一份覆盖样式，后一次注册替换前一次的 CSS 文本。内部维护实例专属的 `CSSStyleSheet`（不支持 `adoptedStyleSheets` 时降级为 `<style data-ui-instance-style>`），按 `[baseSheet, classCustomSheet?, instanceCustomSheet?]` 顺序合成 `adoptedStyleSheets`。
2. **类级全局样式表 `public static registerClassStyle(cssText: string): void`**：
   - 为该组件类的所有实例（含已挂载实例与后续新建实例）统一更新品牌定制 `CSSStyleSheet`。
3. **宿主状态属性反射 `protected reflectState(attrName: string, active: boolean): void`**：
   - 幂等同步宿主布尔属性（当 `this.hasAttribute(attrName) !== active` 时调用 `this.toggleAttribute(attrName, active)`），供外部 CSS 通过 `v-input[focused]::part(base)` 等选择器感知组件内部交互态。

---

## 4. 生命周期与自动资源回收

### 4.1 严格遵循 Custom Elements 规范的时序
1. **`constructor()`（纯净构造）**：
   - 仅执行 `super()`、`this.attachShadow({ mode: 'open' })` 以及 `this.data = new DataManager(this, this.createDefaultData())`。
   - **禁止**在构造函数内访问宿主 Attributes、读取宿主 Light DOM 子节点（如 `this.innerHTML`）或触发 `onInit / onMounted`。首次连接并不保证 HTML 解析器已处理所有子节点。依赖投射内容时需考虑后续 `slotchange`。
2. **首次连接延迟初始化（`connectedCallback`）**：
   - 每次连接先创建挂载期 `AbortController`。仅在首次连接应用静态 Shadow DOM 模板与样式并标记已初始化，再调用 **`this.onInit()`**（整个元素实例生命周期内**严格只执行一次**），随后仅向 `onInit` 新注册的监听器补发当前已存在的观察属性，跳过初始化中已触发回调的属性。
   - 每次进入文档树时调用 **`this.onMounted(this.mountSignal)`**（修复旧版构造期与连接期重复调用两次 `onMounted` 的缺陷），并调度一次初始渲染检查（若存在待刷新脏属性）。
3. **卸载与自动清理（`disconnectedCallback`）**：
   - 取消尚未执行的帧渲染任务（`cancelAnimationFrame`）。
   - 触发当前挂载期 `AbortController.abort()`，并逆序执行所有通过 `this.addDisposer(fn)` 注册的清理回调（随后清空本次挂载的 disposer 列表）。
   - 调用 **`this.onRemoved()`**。

```mermaid
sequenceDiagram
    participant App as "业务代码 / 浏览器"
    participant Base as "BaseElement"
    participant Sub as "子类组件"

    App->>Base: document.createElement / HTML 解析
    Base->>Base: attachShadow + 初始化 DataManager (不触碰宿主 DOM)
    App->>Base: 插入文档树 -> connectedCallback()
    Base->>Base: 创建挂载期 AbortController
    alt 首次挂载
        Base->>Base: ShadowCache 挂载样式表与克隆模板
        Base->>Sub: onInit() (仅一次) + 初始属性补发
    end
    Base->>Sub: onMounted(mountSignal)
    loop 运行期交互与状态变更
        App->>Base: setProperty(key, val) / setAttribute(key, val)
        Base->>Sub: 同步触发 Property/Attribute Listeners
        opt Property 变化或显式 requestRender()
            Base->>Base: 合并渲染请求
            Base->>Sub: 下一帧回调 onRender(changedProps)
        end
    end
    App->>Base: 移出文档树 -> disconnectedCallback()
    Base->>Base: 取消待执行 rAF + abort(mountSignal) + 执行 disposers
    Base->>Sub: onRemoved()
```

### 4.2 挂载期副作用管理 API
为防止组件移除后遗留 `document` 全局事件或 `ResizeObserver` 内存泄漏，提供两种声明式托管手段：
- **`protected get mountSignal(): AbortSignal`**：可直接传入原生事件选项，如 `document.addEventListener('mousemove', onMove, { signal: this.mountSignal })`，元素卸载自动解绑。
- **`protected addDisposer(dispose: () => void): void`**：在 `onMounted` 中注册任意清理函数（如 `this.addDisposer(() => resizeObserver.disconnect())`），在 `disconnectedCallback` 时自动执行。

---

## 5. `DataManager` 双通道状态与帧合并调度

### 5.1 初始状态工厂（`createDefaultData`）
- 新增 `protected createDefaultData(): this['defaultData']`，默认实现返回 `this.defaultData`。
- **不再使用 `JSON.parse(JSON.stringify(defaultData))`**：推荐子类在 `defaultData` getter（或 `createDefaultData`）中每次直接返回新字面量对象，从而原生支持 `undefined`、`Map`、`Set`、函数引用及复杂实例，并消除 JSON 序列化开销。[初始数据克隆](../../element/core/source/element.ts)递归处理普通对象、数组、Map 的值和 Set 成员，并重建 Date、RegExp。函数与其他自定义类实例保留原引用。

### 5.2 Property 通道与帧合并渲染（`requestRender` / `onRender`）
1. **同步精确监听**：
   - `setProperty(key, value)` 采用 `Object.is(legacy, value)` 判等；值未变化时直接返回。
   - 值变化时更新 `stash[key]`，同步依次调用 `addPropertyListener(key, fn)` 注册的监听器（保持现有组件即时联动能力）。
   - `touchProperty(key)` 用于引用对象内部原地修改后强制触发监听与渲染调度。
2. **统一帧合并调度（内置节流）**：
   - 每次 `setProperty` 或 `touchProperty` 生效后，自动将 `key` 记入实例的内部脏属性集合，并调用 **`this.requestRender()`**。
   - `requestRender()` 在同一帧内幂等合并多次调用（浏览器环境使用 `requestAnimationFrame`，无 `requestAnimationFrame` 环境自动降级为 `queueMicrotask`）。
   - 帧回调触发时，快照并清空脏属性集合，调用子类 **`protected onRender(changedProps: ReadonlySet<keyof this['defaultData']>): void`**。上层组件可将 DOM 重绘集中放入 `onRender`，无需各自手写 rAF 锁。

### 5.3 Attribute 通道（单一触发源保证）
- 外部或内部修改 HTML Attribute 时，严格遵循**单一事件源**，根除双重触发：
  1. `data.setAttribute(key, value)`：若 `this.root.getAttribute(key) === value` 则直接短路；否则调用 `this.root.setAttribute(key, value)`。
     - 对观察属性，优先依赖浏览器同步触发的 `attributeChangedCallback(key, oldVal, newVal)` 在 `oldVal !== newVal` 时调用 `data.emitAttribute(key, newVal ?? '', oldVal ?? '')`。
     - 若本次变更未收到对应同步通知（包括非观察属性和部分测试桩），由 DataManager 补发一次。Attribute 监听本身不会自动标记 Property 为脏。
  2. `data.removeAttribute(key)`：移除宿主属性，遵循同样的单一触发规则（新值传 `''`）。

---

## 6. 元素注册与事件派发

- **`registerElement(name: string, ElementClass: CustomElementConstructor)`**：
  1. 若当前处于浏览器环境（`typeof window !== 'undefined' && typeof document !== 'undefined'`），首先调用 `ensureThemeInjected(document)` 确保全局主题令牌已挂载。
  2. 检查幂等性：若 `!window.customElements.get('v-' + name)`，才执行 `window.customElements.define('v-' + name, ElementClass)`；若已注册同名且不同构造器，在 `DEBUG` 模式下输出 `console.warn` 而不中断主线程。
- **`dispatch<T>(eventName: string, options?: CustomEventInit<T>): boolean`**：
  - 封装 `new CustomEvent<T>(eventName, { bubbles: true, cancelable: true, ...options })` 并返回 `this.dispatchEvent(event)` 结果（允许外部 `preventDefault()` 拦截可取消事件）。

---

## 7. 主题令牌系统（SSR 安全 + 明暗双主题）

### 7.1 注入、主题切换 API 与 `@layer ui-base` 防 SSR FOUC 静态导出
- **三级级联基线层（`@layer ui-base, ui-themes; @layer ui-base { ... }`）**：`THEME_CSS` 统一封装在 `@layer ui-base` 中，确保 `@itharbors/ui-themes`（`@layer ui-themes.*`）无论先加载还是后注入均稳定覆盖线框默认令牌，而业务侧未分层 CSS 又可无 `!important` 自然覆盖主题层。
- **`ensureThemeInjected(targetDoc?: Document): void`**：在 `document.head` 中查找 `style[data-itharbors-ui-theme]`，不存在时注入一次，支持幂等调用；无 `document` 时安全跳过。
- **`setTheme(mode: 'light' | 'dark', targetDoc?: Document): void`**：设置 `document.documentElement.setAttribute('data-ui-theme', mode)`，驱动全局组件实时切换明暗配色。
- **静态样式表导出 `@itharbors/ui-core/theme.css`（`bundle/theme.css`，`0.43 KB gzip`）**：构建期直接从 `THEME_CSS` 提取压缩生成，供 SSR 或纯静态 HTML 在 `<head>` 直引以避免首屏 FOUC（`ui-core.esm.js` 实测 `3.49 KB <= 3.50 KB gzip`）。

### 7.2 设计令牌规范表（Design Tokens）
令牌挂载于 `:root`（默认 `light`）与 `:root[data-ui-theme="dark"], [data-ui-theme="dark"]`（暗色模式），兼顾通用 UI 与专业深色 IDE 画布需求，并**完整兼容旧版变量名**：

| 令牌分组 | CSS 变量名 | Light 默认值 | Dark 默认值 | 说明 |
| :--- | :--- | :--- | :--- | :--- |
| **画布与表面色** | `--ui-color-bg` | `#f5f5f5` | `#1f1f1f` | 画布/底层容器背景（供 `<v-graph>` 等使用） |
| | `--ui-color-surface` | `#ffffff` | `#2b2b2b` | 面板、节点卡片、树背景表面色 |
| | `--ui-color-surface-hover` | `#f0f0f0` | `#383838` | 行/节点悬停表面色 |
| | `--ui-color-surface-selected` | `#e6f4ff` | `#112a45` | 选中项高亮背景色 |
| | `--ui-color-grid` | `#e0e0e0` | `#3a3a3a` | 画布网格线颜色 |
| **文本与边框色** | `--ui-color-text` | `#262626` | `#e5e5e5` | 主文本颜色 |
| | `--ui-color-text-secondary` | `#8c8c8c` | `#a3a3a3` | 次要说明/图标颜色 |
| | `--ui-color-border` | `#d9d9d9` | `#434343` | 常规容器/节点边框颜色 |
| **品牌与语义色** | `--ui-color-default` | `var(--ui-color-surface)` | `var(--ui-color-surface)` | 向后兼容默认面色 |
| | `--ui-color-primary` | `#1677ff` | `#1668dc` | 主品牌/焦点激活色 |
| | `--ui-color-success` | `#00b578` | `#00a870` | 成功状态色 |
| | `--ui-color-danger` | `#ff3141` | `#e34d59` | 危险/错误状态色 |
| | `--ui-color-warn` | `#ff8f1f` | `#ed7b2f` | 警告状态色 |
| **语义对比与描边** | `--ui-color-default-contrast` | `var(--ui-color-text)` | `var(--ui-color-text)` | 默认表面对比文本色 |
| | `--ui-color-<primary\|success\|danger\|warn>-contrast` | `#ffffff` | `#ffffff` | 彩色实心背景上的文字对比色 |
| | `--ui-color-default-line` | `var(--ui-color-border)` | `var(--ui-color-border)` | 默认描边色 |
| | `--ui-color-<primary\|success\|danger\|warn>-line` | 同对应语义主色 | 同对应语义主色 | 语义边框色 |
| **尺寸与动效** | `--ui-size-line` / `--ui-line-height` | `24` / `24px` | 同左 | 保留无单位数值兼容 `calc()`，新增带 `px` 便捷变量 |
| | `--ui-size-font` / `--ui-font-size` | `12` / `12px` | 同左 | 标准字号 |
| | `--ui-size-radius` / `--ui-radius` | `4` / `4px` | 同左 | 标准圆角 |
| | `--ui-anim-duration` | `0.2s` | 同左 | 交互过渡动画时长 |

### 7.3 可复用宿主样式预设（`style` 导出对象）
保持导出 `style.solid`、`style.hollow`、`style.line` CSS 片段，支持宿主通过 `color="primary|success|danger|warn"`、`[disabled]`、`[readonly]` 声明状态外观。

## 可选的表单基类

`@itharbors/ui-core/form` 导出的 `FormElement` 继承同一份 `BaseElement`，按需加载，不自动注册元素。静态 `formAssociated` 启用浏览器的表单关联，实例用 ElementInternals 同步提交值和约束。在 onInit 绑定控件、焦点、键盘和复位逻辑，fieldset 的有效禁用状态由 `:disabled` 判断，不能写回宿主 disabled 属性。表单控件的值、复位基线和键盘规则见[原语规范](./primitives.md#字段关联与提交)。
