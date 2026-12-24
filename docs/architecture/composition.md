# 元素准入与组合复用

新增需求先写出用户动作、状态归属、键盘路径和可访问名称，再依序判断。能在前一层完整满足时就停止。

1. **样式**。颜色、密度、徽标和装饰点使用令牌、类、伪元素或公开的 `::part()`。状态必须有文字等非颜色线索。
2. **组合**。优先复用原生语义和现有元素。可跨应用复用的结构进入 [蓝图源](../../scripts/blueprints-source.js)。业务文案、导航、权限、网络请求和状态映射留在应用。
3. **行为**。先验证原生控件。多个组合确实共享交互时，抽取无框架依赖的行为，说明挂载、键盘、事件、焦点恢复和销毁路径。禁止重复绑定或遗留全局监听。
4. **增强元素**。仅扩展同一职责且兼容已有默认行为的能力。避免通过 mode 堆叠无关角色。
5. **新增元素**。提交设计时列明独立语义、状态或生命周期，展示现有组合失效的具体案例，说明替代方案、焦点模型、公共契约、体积与测试。无法证明需要独立标签时保持组合。元素数量不设硬上限。

## 首批可运行参考

| 蓝图 | 复用方式 | 边界 |
| --- | --- | --- |
| [反馈与状态](http://localhost:4000/#/blueprints/status-feedback) | panel、text、伪元素、details | 徽标和状态点共享状态文案，折叠由 summary 触发 |
| [分段筛选](http://localhost:4000/#/blueprints/segmented-filter) | fieldset、radio、text、panel | 同组单选，方向键切换，可显示空状态。标签页导航另行设计 |
| [多行字段](http://localhost:4000/#/blueprints/textarea-field) | label、textarea、text | 保留原生必填、长度、表单关联和输入法。多实例使用不同 id |
| [浮层控件](http://localhost:4000/#/blueprints/popup-controls) | popup、button、原生菜单按钮 | 支持嵌套菜单、非模态面板和无交互提示 |
| [可调分栏](http://localhost:4000/#/blueprints/split-layout) | divider、panel、CSS Grid | 百分比布局，应用自行管理偏好持久化 |
| [复制与确认](http://localhost:4000/#/blueprints/confirm-copy) | button、Clipboard、dialog | 仅在用户明确确认后执行业务动作，示例不修改数据 |
| [切换工具栏](http://localhost:4000/#/blueprints/toggle-toolbar) | button、text、aria-pressed | 方向键移动，空格或回车独立切换各按钮 |
| [标签页](http://localhost:4000/#/blueprints/tab-panels) | button、panel、嵌套工具栏 | 仅用于即时展示本地内容，焦点跟随选择，表单单选仍用 radio |

## 行为模块

在元素已注册并挂载后调用。行为独立导入，主入口不加载。每个实例返回清理函数，在路由切换、React effect 清理或容器移除前调用。对同一节点重新绑定会先清理旧监听。

```js
import '@itharbors/ui-primitives/popup';
import '@itharbors/ui-primitives/divider';
import { bindPopup } from '@itharbors/ui-primitives/behaviors/popup';
import { bindSplit } from '@itharbors/ui-primitives/behaviors/split';

const releasePopup = bindPopup(document.querySelector('v-popup'), 'menu');
const releaseSplit = bindSplit(document.querySelector('v-divider'), 40);
// 卸载时调用
function dispose() {
    releasePopup();
    releaseSplit();
}
```

- `bindPopup(popup, kind)` 接受 `tooltip`、`popover` 或 `menu`。直接子节点依次为可聚焦的 `slot="anchor"` 触发器与内容容器。由行为管理 open，调用者负责唯一 ID 和 ARIA 关联。Esc 关闭最上层，点击外部或焦点移出关闭。提示由聚焦或悬停触发。面板支持 `data-initial-focus` 和 `data-dismiss`。菜单项使用原生 button 加 `role="menuitem" tabindex="-1"`，方向键循环，Home/End 跳转，选择或 Esc 后焦点回到触发器。子菜单在父菜单内放置另一个 v-popup，锚点为带 aria-haspopup="menu" 的菜单项。每层分别绑定，右键展开，左键回到父级，选择叶子项关闭本组菜单。Home/End 和上下键只在当前层移动。Esc 一次关闭一层。第三个参数支持 closeOnEscape、closeOnOutside、closeOnFocusOut、restoreFocus，默认均为 true。外部点击或焦点离开时尊重新的焦点。动态移除前调用清理函数。
- `bindSplit(handle, initial = 40, options = {})` 在父容器设置 `--split`，范围 15% 至 85%。手柄设置可访问名称、aria-controls 和 touch-action。竖线控制列宽，横线控制行高，方向键每次 2 个百分点，Shift 加速至 10，Home/End 到边界，双击或 Enter 复位。指针取消时释放捕获。仅在挂载期间写入父容器变量，卸载时恢复原值。原生分隔条通过 aria-orientation 指定方向。
- 可选参数 `unit` 为 `%` 或 `px`，`property` 指定布局变量，`min/max` 设置同单位上下限，`step/fastStep` 控制普通与 Shift 步长，`reset` 指定独立复位值。百分比模式可通过 `precision` 设置小数位数。拖动中手柄带 `data-resizing`。仅当用户实际改变尺寸时调用 `onChange(value)`，由应用决定是否存储。
- 独立 HTML 内嵌同源行为代码，预览站直接导入模块。蓝图体积估算只统计元素包，未包含示例脚本和样式。

## Harbors 消费验证

完成构建后执行 `node scripts/test-harbors.js ../harbors/frontend`。脚本从指定目录读取已安装的 React、React DOM 及设计系统 tokens.css，在内存构建独立页面。以容器变量映射 Graphite/Pearl，检查面板表面色、受控输入和清空按钮。通过 React 19 的自定义元素事件属性 `oninput` 读取 `event.detail.value`。生产接入应留在 Harbors 的 design-system 入口。此测试未覆盖应用路由、移动端返回栈、业务权限或 Radix 迁移。

## 验收

- 在变更说明中记录选用的层次和原因。蓝图列出实际使用的标签、导入、角色、适用边界与可复制代码。
- 校验窄屏、主题、键盘与可访问名称。公共 API 变更同步组件文档和机器契约。
- 运行 `npm run build`、`npm test`、`npm run test:browser`。核对预览、CLI 与生成物一致性。

## 多行输入与原生对话框

原生 textarea 保留多行编辑、标签与表单语义，dialog 负责模态隔离与焦点范围。两个行为通过 primitives 的独立子路径导入，不注册标签。重复绑定会释放旧实例。

- `@itharbors/ui-primitives/behaviors/textarea` 导出 `bindTextarea(field, { maxHeight: 240 })`。以原生 rows 高度为下限，按内容和宽度更新，达到像素上限后内部滚动。输入和表单重置自动更新。程序赋值后调用返回对象的 refresh()，卸载调用 dispose() 恢复内联样式。
- `@itharbors/ui-primitives/behaviors/dialog` 导出 `bindDialog(dialog, options)`。可指定 trigger、closeOnEscape（默认开启）、closeOnBackdrop（默认关闭）和 onClose(value)。返回 open()、close(value) 与 dispose()。每次打开清空旧返回值，原生 autofocus 控制初始焦点，关闭回到打开前的元素。遮罩仅在按下与释放均在内容外时关闭。销毁不会触发业务确认。使用明确的确认值，取消和 Esc 均不执行业务动作。

## 组合焦点与切换

从 `@itharbors/ui-primitives/behaviors/controls` 按需导入。两个蓝图共享工具栏模板和挂载逻辑。只有多个按钮需要共享一个 Tab 入口时才接管焦点。

- `bindRovingFocus(group, { orientation, wrap, onMove })` 管理直接子级原生 button。默认横向循环，支持 vertical、Home/End 和横向 RTL，跳过禁用及 hidden 项。初始优先显式 tabindex="0"，其次选中项。初始化及焦点、点击或刷新改变当前项时调用 onMove(button)。动态增删、显隐或禁用后调用返回对象的 refresh()。dispose() 恢复原 tabindex。
- `bindToggle(button, { onChange })` 用 aria-pressed 保持开关状态，原生 click 统一处理键盘与指针。onChange(pressed, button) 在 click 切换状态时调用。清理函数保留当前状态。按钮使用 type="button" 和稳定名称。
- 标签页示例用 aria-controls 关联同一容器内的面板，选择归蓝图管理。每个实例须分配唯一 ID。面板切换保留内部工具栏状态，卸载时逐个释放绑定。

## React 与移动端验证范围

React 19 通过开发依赖运行独立测试。注册元素后再渲染，使用 ref 调用 focus()，将对象数组直接交给 options 属性，自定义事件通过小写 oninput、onchange 读取 detail.value。表单取消用 onClick 中的 preventDefault()。测试包含 StrictMode 挂载、受控值更新和卸载。

浏览器测试使用 Chromium 触摸模拟和合成 visualViewport 变化。真实设备的键盘、缩放和浏览器焦点策略需另行验证。

## 发布前复测

1. 在根目录运行 `npm run build`、`npm test` 和 `npm run test:packages`。最后一条命令在临时目录离线安装六个 npm 压缩包，检查子路径、类型、图预设、CLI 清单以及蓝图引用的资产版本和文件名。它不会上传包。
2. 已安装 Chrome 的开发机可用 `npx playwright-core install firefox webkit` 安装其余引擎。运行 `npm run test:browsers` 执行全套，或用 `node scripts/test-browser.js webkit` 单独复测。Firefox 使用触摸与窄视口模拟，未启用 Playwright 的 isMobile 选项。
3. 单独记录 Safari 和移动设备上的结果。通过 `npm start` 运行预览站，手机在可信局域网使用开发机地址访问。以下检查需记录浏览器、系统、输入法及结果。WebKit 引擎和合成事件无法证明真实设备行为。

| 入口 | 操作 | 期望 |
| --- | --- | --- |
| `#/elements/input` | 用拼音键盘输入并按 Enter 选词，再移出焦点 | 选词不提前触发 change，提交后最终值正确 |
| `#/blueprints/textarea-field` | 软键盘展开时连续换行，再清空、旋转屏幕 | 随内容调整，240px 后内部滚动，清空恢复行高 |
| `#/blueprints/popup-controls` | 触摸打开排序子菜单并选择，点外部关闭，测试横竖屏 | 子菜单可点，选择后收起，浮层不被视口边缘裁切 |
| `#/blueprints/confirm-copy` | 依次确认、取消，外接键盘按 Esc 关闭 | 取消不沿用上次确认值，键盘焦点回到触发器 |
| `#/blueprints/split-layout` | 拖动分栏后中断触摸，再次拖动 | 不残留拖拽状态，可再次调整 |

## 布局与局部密度

布局只负责排列和间距，保持原生 DOM 顺序、角色与键盘行为。按需导入 `@itharbors/ui-themes/layout.css`，无需注册元素。它与明暗主题、皮肤独立，可用于普通 HTML。

```html
<section class="ui-stack" data-ui-density="compact">
  <div class="ui-row"><button type="button">预览</button><button type="button">保存</button></div>
  <div class="ui-grid" style="--ui-grid-min: 16rem"><article>正文</article><article>说明</article></div>
</section>
```

- `.ui-stack` 单列，`.ui-row` 横排且允许换行，`.ui-grid` 按可用宽度自动分列，默认最小列宽 12rem，窄容器收为一列。局部 CSS 变量 `--ui-layout-gap` 可覆盖间距。
- `data-ui-density` 在组合根设置。auto 跟随皮肤，间距为行高减 16px，限定为 4–12px。compact 使用 4px 间距，comfortable 使用 12px。密度仅改变组合留白，保留控件自身高度、命中区域与虚拟列表行高。
- 八套 Composition 蓝图支持预览调节，切换时保留控件状态。复制 HTML、CLI 命令和代码区使用当前密度。CLI 示例为 `itharbors-ui blueprint tab-panels --density compact --json` 或 `itharbors-ui build "标签页" --density comfortable --json`。MCP 的 ui_get_blueprint、ui_compose_kit 同样接受 density。编辑器专用蓝图保留原有布局。

## 拼装独立蓝图

在预览站 `#/blueprints` 的「拼装蓝图」中按顺序添加通用组合，可重复添加，切换堆叠或响应式网格，复制完整 HTML 或 CLI 命令。添加、移除会重新挂载示例，调整布局和密度保留已有控件状态。业务数据同步由应用处理。

```sh
itharbors-ui blueprint tab-panels textarea-field textarea-field --layout grid --density compact --json
```

CLI 返回的 code 是单个 HTML 文档。MCP 的 ui_get_blueprint 接受首个 id 和有序的 additionalIds 数组，以及 layout 和 density。布局默认 stack，也可选 grid。只有 Composition 类别支持拼装，整页编辑器保留自己的启动逻辑。单个 ID 不指定布局时保持原契约。

拼装器只读取仓库生成的模板。不同实例使用独立的 ID、标签关联、ARIA 引用和表单字段名，每类行为仅加载一次。新增组合须使用双引号属性，样式以 .ui-recipe 为根，交互在实例根内查询。不得依赖固定 ID 选择器或跨实例 DOM。独立页面使用同一份 import map，预览路由卸载时清理所有行为。
