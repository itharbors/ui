# 预览服务与运行行为

- **设计状态**：现行
- **归属**：预览站与蓝图工具链

在根目录依次运行 `npm install`、`npm run build`、`NO_OPEN=1 npm start`，打开 [本地总览](http://localhost:4000/#/overview)。可用 `PORT` 覆盖端口。[视觉基准和模板目标](../architecture/preview-site.md)保留在原路径。

## 数据和路由

[服务](../../scripts/server.js)挂载 `/public`、`/behaviors`、各包存在的 `example/` 与 `bundle/`，并提供根 `/llms.txt`、`/blueprints.json`、`/custom-elements.json` 及 primitives、tree、graph 的子包 CEM。哈希由[前端路由](../../scripts/server/public/app.js)解析。

| 路由 | 内容与实现边界 |
| --- | --- |
| `#/overview`、`#/styling` | 默认总览、分类、焦点演示、样式与令牌见[基础页](../../scripts/server/public/foundations.js) |
| `#/elements/<name>` | [导航分组](../../scripts/server/public/registry.js)显式列出十个原语与 Tree、Graph，共 12 个独立页面。15 个 CEM 标签还包括 `v-tree-item`、`v-graph-node`、`v-graph-node-param`，它们随父引擎展示 |
| `#/blueprints` | 13 张蓝图卡片，含可重复添加通用组合的拼装区 |
| `#/blueprints/<id>` | 单条蓝图的可交互舞台、元素职责、护栏和独立 HTML |

[生成器](../../scripts/cem.js)写出 `cem-data.js` 的元素信息、蓝图和拼装函数。预览的分类导航、控件和场景仍由站点代码定义。新增原语时同时核对注册入口、CEM、导航和[原语沙盒](../../scripts/server/public/simple-page.js)。沙盒需要元数据和交互定义同时存在，缺一显示 `Element not found`。事件栏显示最新一条，悬停可查看最近五条，包括演示代码记录的操作。

搜索框按标题、标签和关键词过滤，Cmd/Ctrl + K 聚焦。明暗与皮肤分别保存到 `ui-doc-theme`、`ui-doc-skin`。Standalone 在当前页切换并更新查询参数，例如 `/?standalone=1#/elements/button`，保留哈希路由。

## 引擎工作台

- [Tree](../../scripts/server/public/engine-tree.js) 有大纲、虚拟滚动、自定义模板三种场景。压测可选 1k、10k、100k，定位按钮取索引 50000 或最后一行。大纲页监听 `item-drop` 记录日志。要验证消费方重排，使用 `#/blueprints/tree-graph-sync`，该示例将 `before` 插到目标前，另两种位置插到目标后，再重建平铺顺序。
- [Graph](../../scripts/server/public/engine-graph.js) 有骨架、流程图、类图、端口过滤和压测五种场景。骨架和压测使用 `wireframe-studio`，压测可选 100、500、1000 个节点。检查器编辑节点，工具栏支持连线类型、吸附、自动删除、Fit View 和 JSON。站内预设由演示代码注册，验证包子路径另用[离线安装测试](../../scripts/test-packages.js)。

> **已知偏差**　[工作台](../../scripts/server/public/engine-tree.js#L263-L275)读取 `items` 和 `dragIds`，而 [Tree 事件](../components/tree.md)提供 `selectedItems` 和 `sourceIds`。在大纲场景选中 `docs` 时，检查器能显示 ID，名称却显示为「—」。把 `docs/overview` 拖到 `docs/taxonomy` 上时，日志的来源显示为 `undefined`。复测时核对名称和来源是否分别显示为 `docs` 和 `docs/overview`。

## 蓝图生命周期

[蓝图页](../../scripts/server/public/blueprints-page.js)为五个编辑器示例分别编写舞台。八套 `Composition` 从生成的 HTML 提取样式与 `.ui-recipe`，再绑定本地行为。复制的独立页面使用模板自带的模块和 import map。布局与密度由 [layout.css](../../element/themes/source/layout.css) 提供，和全局皮肤独立。

拼装区和 [CLI/MCP](./cli-mcp.md#单条蓝图和拼装)共用拼装算法。增删实例会先释放旧行为再挂载。切换布局或密度只更新容器、代码和复制命令，保留输入状态。路由切换时执行上个视图返回的清理函数。[浏览器回归](../../test/browser.e2e.js)覆盖单页交互、密度、重复 ID 的隔离和拼装代码一致性。
