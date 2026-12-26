# 消费验证与发布前复测

- **设计状态**：现行
- **归属**：工作区验证工具链

## Harbors 消费验证

仅在具备本地 Harbors 消费项目时，完成构建后执行 `node scripts/test-harbors.js ../harbors/frontend`。脚本从指定目录读取已安装的 React、React DOM 及设计系统 tokens.css，在内存构建独立页面。以容器变量映射 Graphite/Pearl，检查面板表面色、受控输入和清空按钮。通过 React 19 的自定义元素事件属性 `oninput` 读取 `event.detail.value`。生产接入应留在 Harbors 的 design-system 入口。此测试未覆盖应用路由、移动端返回栈、业务权限或 Radix 迁移。

## React 与移动端验证范围

[增量交互用例](../../test/integration-browser.js)覆盖负 tabIndex、禁用 fieldset 与加载切换。JSX 小写 `onkeydown`、`onkeyup` 直接收到原生 KeyboardEvent，可用 isComposing 和 currentTarget。React 19 通过 `onPointerDown`、`onPointerUp`、`onContextMenu` 等处理合成事件，currentTarget 是绑定元素，底层事件在 nativeEvent。键盘与委托监听可以同时存在，同一动作只选择一条监听路径。

[React 与移动端用例](../../test/p1-browser.js)通过开发依赖运行。注册元素后再渲染，使用 ref 调用 focus()，将对象数组直接交给 options 属性，自定义事件通过小写 oninput、onchange 读取 detail.value。表单取消用 onClick 中的 preventDefault()。测试包含 StrictMode 挂载、受控值更新和卸载。

在 React 19.3.1 中，原生 `addEventListener` 和 JSX 小写 `oninput`、`onchange` 直接收到宿主派发的 `CustomEvent`。驼峰 `onInput`、`onChange` 收到 React 合成事件，载荷在 `event.nativeEvent.detail`。`React.JSX` 的输入和提交回调按此区分，框架无关的 `JSX` 保留原有事件类型。连字符事件名必须原样保留，例如 `onitem-drop`、`onnode-connected`。不生效的驼峰别名仅为兼容旧声明保留，已标记弃用。建议按事件名使用小写绑定或在宿主上直接监听，同一业务回调只绑定一次。清空和展开状态使用 `onclear`、`onopen-changed`。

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
