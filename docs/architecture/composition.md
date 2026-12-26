# 元素准入与组合复用

- **设计状态**：现行
- **归属**：primitives、themes 与蓝图工具链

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
| [切换工具栏](http://localhost:4000/#/blueprints/toggle-toolbar) | 原生 button、v-text、aria-pressed | 方向键移动，空格或回车独立切换各按钮 |
| [标签页](http://localhost:4000/#/blueprints/tab-panels) | 原生 button、v-panel、嵌套工具栏 | 仅用于即时展示本地内容，焦点跟随选择，表单单选仍用 radio |

## 行为模块

在元素已注册并挂载后调用。行为独立导入，主入口不加载。按各模块的返回类型，在路由切换、React effect 清理或容器移除前调用清理函数或 dispose()。对同一节点重新绑定会先清理旧监听。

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

- `bindPopup(popup, kind)` 接受 `tooltip`、`popover` 或 `menu`。直接子节点依次为可聚焦的 `slot="anchor"` 触发器与内容容器。由行为管理 open，调用者负责唯一 ID 和 ARIA 关联。Esc 关闭最上层，点击外部或焦点移出关闭。提示由聚焦或悬停触发。面板支持 `data-initial-focus` 和 `data-dismiss`。菜单项使用原生 button 加 `role="menuitem" tabindex="-1"`，方向键循环，Home/End 跳转，选择或 Esc 后焦点回到触发器。子菜单在父菜单内放置另一个 v-popup，锚点为带 aria-haspopup="menu" 的菜单项。每层分别绑定，右方向键展开，左方向键回到父级，选择叶子项关闭本组菜单。Home/End 和上下键只在当前层移动。Esc 一次关闭一层。第三个参数支持 closeOnEscape、closeOnOutside、closeOnFocusOut、restoreFocus，默认均为 true。外部点击或焦点离开时尊重新的焦点。动态移除前调用清理函数。
- `bindSplit(handle, initial = 40, options = {})` 在父容器设置 `--split`，范围 15% 至 85%。手柄设置可访问名称、aria-controls 和 touch-action。竖线控制列宽，横线控制行高，方向键每次 2 个百分点，Shift 加速至 10，Home/End 到边界，双击或 Enter 复位。指针取消时释放捕获。仅在挂载期间写入父容器变量，卸载时恢复原值。原生分隔条通过 aria-orientation 指定方向。
- 可选参数 `unit` 为 `%` 或 `px`，`property` 指定布局变量，`min/max` 设置同单位上下限，`step/fastStep` 控制普通与 Shift 步长，`reset` 指定独立复位值。百分比模式可通过 `precision` 设置小数位数。拖动中手柄带 `data-resizing`。仅当用户实际改变尺寸时调用 `onChange(value)`，由应用决定是否存储。
- 独立 HTML 内嵌同源行为代码，预览站直接导入模块。蓝图体积估算只统计元素包，未包含示例脚本和样式。

## Harbors 消费验证

见复测指南的 [Harbors 消费验证](../guides/verification.md#harbors-消费验证)。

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

见复测指南的 [React 与移动端验证范围](../guides/verification.md#react-与移动端验证范围)。

## 发布前复测

见复测指南的[发布前复测步骤](../guides/verification.md#发布前复测)。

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

CLI 返回的 code 是单个 HTML 文档。MCP 的 ui_get_blueprint 接受首个 id 和有序的 additionalIds 数组，以及 layout 和 density。布局默认 stack，也可选 grid。只有 Composition 类别支持拼装，整页编辑器保留自己的启动逻辑。CLI 单个 ID 不指定布局时保持原契约。MCP 省略 layout 和 additionalIds 才返回单条蓝图，空数组也会触发拼装。详见 [CLI 与 MCP](../tooling/cli-mcp.md)。

拼装器只读取仓库生成的模板。不同实例使用独立的 ID、标签关联、ARIA 引用和表单字段名，拼装器对相同的绑定脚本文本去重。新增组合须使用双引号属性（当前为 `id`、`name`、`for`、`aria-controls`、`aria-labelledby`、`aria-describedby` 中的标识符加实例前缀），样式以 .ui-recipe 为根，交互在实例根内查询。不得依赖固定 ID 选择器或跨实例 DOM。独立页面使用同一份 import map，预览路由卸载时清理所有行为。

## 搜索、字段与分层关闭

筛选和结果导航由调用方提供。单一固定值用 v-select。输入后检索一组命令时，组合 v-input 或原生 input 与普通结果容器。无需增加第二种选择元素或依赖渲染框架。

```js
import { bindSearch } from '@itharbors/ui-primitives/behaviors/search';

const search = bindSearch(field, results, {
    trigger,
    fallbackFocus,
    onQuery: value => filterResults(value),
    onSelect: (id, row) => activateResult(id, row),
    onOpenChange: (open, reason) => observeSearch(open, reason),
});
search.open();
// 应用更新候选后可立即调用 search.refresh()，卸载时调用 search.dispose()
```

- 每行用唯一、非空字符串 `data-value` 标识，内容由应用渲染，行本身不需要是按钮。禁用用 disabled 或 aria-disabled="true"。列表更新、隐藏、重排和禁用变更自动刷新。按 ID 保留活动行，无匹配时定位第一个可用项。用 `[data-active]` 设置高亮。行为维护 combobox/listbox/option 语义，跨 Shadow DOM 的活动项与受控列表依赖浏览器的 ARIA 元素引用支持。
- open() 聚焦输入，input 调用 onQuery，程序赋值不会自动过滤。上下键循环并滚动到活动行。Enter 只选择一次，空列表不提交表单。组字期间键盘留给输入法。点击或 Enter 先关闭后通知 onSelect，允许新页面接管焦点。Esc 和 close() 回到触发器，触发器已卸载则用 fallbackFocus。Tab 和外点不抢焦点。onOpenChange 原因包括 api、trigger、input、keyboard、tab、escape、select、outside 和 disabled。
- 标签、错误说明、原生表单的键盘提交见[字段关联与提交](../components/primitives.md#字段关联与提交)。表单保存只绑定 submit。搜索拦截的 Enter 不再提交。
- bindDialog 与 bindPopup 共同支持 `beforeClose(reason)`、`onOpenChange(open, reason)` 和 fallbackFocus。由控制器 open()/close() 管理开合，close() 返回是否允许关闭。同步返回 false 可拒绝关闭，应用可在异步确认完成后解除拒关条件并再次调用 close()。面向弹窗的表单应在 submit 中 preventDefault，再走控制器，直接调用原生 dialog.close()、method="dialog" 或直接写 popup.open 会绕过关闭策略。销毁时调用 dispose()，bindPopup 原来的可调用清理函数仍然有效。
- 模态范围由 showModal() 保证。将子弹层放在所属 dialog 内。Esc 和外点按打开次序只退出最上层，程序触发多层关闭时从子层开始清理。应用不要在捕获阶段抢先执行全局取消。浏览器历史、目标权限、忙碌状态和保存策略由应用持有。菜单在窄屏使用可滚动内容，图标按钮提供可访问名称。禁止用禁用外观代替真正的 disabled。

### 菜单委托与可选退出过渡

`bindPopup` 管理宿主和一个直接内容容器，触发器使用 `slot="anchor"`。直接写 `v-popup.open = false` 仍立即隐藏。需要展示退出效果时用控制器驱动开合，保持内容挂载到退出完成。样式由应用提供，过渡时长与 `exitDuration`（毫秒）一致。

```js
import { bindPopup } from '@itharbors/ui-primitives/behaviors/popup';
const menu = bindPopup(popup, 'menu', {
    exitDuration: 140,
    deferDismiss: true,
    beforeClose: () => !busy,
    onOpenChange: (open, reason) => updateState(open, reason),
    onAfterClose: () => removeItems(),
});
// 若打开时尚无菜单项，在渲染出菜单项后调用 menu.refresh()
// 组件卸载前调用 menu.dispose()，原有 menu() 也可清理
```

```css
v-popup::part(popup) { transition: opacity 140ms ease-out; }
v-popup[data-exiting]::part(popup) { opacity: 0; }
@media (prefers-reduced-motion: reduce) {
    v-popup::part(popup) { transition: none; }
}
```

- 直接调用 open() 的原因是 api。方向键打开为 keyboard，ArrowUp 聚焦末项，ArrowDown 和子菜单 ArrowRight 聚焦首项。触发器 click（含 Enter 或 Space 激活）为 trigger。触发器和内容容器先挂载，允许在 onOpenChange 同步渲染选项。refresh() 只补做尚未完成的初始定位，跳过禁用项。
- 直接监听菜单项 click 时默认在原生冒泡阶段处理关闭。使用委托并可能同步卸载时设置 deferDismiss 为 true，行为在下一任务处理 dismiss。委托监听器可用 preventDefault() 取消该次自动关闭。原始 click 只处理一次，不额外合成动作。退出延迟与委托时序独立。
- beforeClose 同步返回 false 时保留当前层和子层，不触发退出、关闭通知或主动还焦。通过后即时移出交互栈、更新 aria-expanded、按现有规则还焦并通知 onOpenChange(false, reason)。配置正数时长后，退出期间 popup.open 暂为 true，宿主有 data-exiting，内容容器 inert。不要把逻辑状态反写给 open 属性。延迟结束隐藏后调用 onAfterClose(reason)。不配置、时长为零或减少动态效果时立即完成。退出中启用减少动态效果也会提前完成。
- 退出期间 open() 会撤销旧定时器和完成通知，恢复内容原始 inert 状态。父级关闭时先完成子层隐藏，避免残留在顶层。dispose() 立即清理且不发业务通知。原生 dialog 仍由 bindDialog 控制，子菜单 Esc 仅关闭菜单。若原生对话框先关闭，其内部弹层强制收起。dialog 自身需要退出动画时，调用方应在允许关闭后、执行控制器 close() 或卸载前完成，原生 close 事件之后无法播放仍处于模态的动画。
