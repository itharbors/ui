# `@itharbors/ui` 设计文档库（Single Source of Truth）

`docs/` 是架构与组件设计的唯一事实源，本页是唯一完整索引。使用示例从[中文](../README.zh-CN.md)或[英文](../README.md)入口开始。开发前阅读 [AGENTS 护栏](../AGENTS.md)，改动后按[维护准则](#设计文档维护准则)核对。

## 目录导航

<a id="1-总体架构与工程规范-architecture"></a>

### 1. 架构决策

| 要做的事 | 主文档 | 维护范围 |
| --- | --- | --- |
| 理解分层、导出和依赖 | [系统总体架构与工程规范](./architecture/overview.md) | 根工作区、构建顺序和生成物边界 |
| 判断是否需要新标签 | [元素准入与组合复用](./architecture/composition.md) | 原生语义、蓝图、行为模块与密度 |
| 设计键盘与无障碍行为 | [节点分类、元素分类与交互行为规范](./architecture/taxonomy.md) | 六类元素与四种焦点模型 |
| 修改预览站视觉与交互目标 | [预览站设计规范与参考图](./architecture/preview-site.md) | 页面模板、视觉基准与待实现目标 |

<a id="2-组件详细设计规范-components"></a>

### 2. 六个子包的契约归属

| 包入口 | 主文档 | 维护范围 |
| --- | --- | --- |
| [`@itharbors/ui-core`](../element/core/README.md) | [底座设计](./components/core.md) | 生命周期、缓存、状态调度、主题令牌 |
| [`@itharbors/ui-primitives`](../element/primitives/README.md) | [原语与行为导出](./components/primitives.md) | 十个标签、属性、部件、事件与独立行为 |
| [`@itharbors/ui-themes`](../element/themes/README.md) | [开放样式契约与体积预算](./architecture/styling-contract.md) | 皮肤、布局 CSS、跨包样式约束和 Gzip 门禁 |
| [`@itharbors/ui-tree`](../element/tree/README.MD) | [树形视图](./components/tree.md) | 虚拟列表、键盘、模板与受控重排 |
| [`@itharbors/ui-graph`](../element/graph/README.MD) | [渲染与交互](./components/graph.md) · [数据与事件](./components/graph-events.md) | 画布、注册表、预设、序列化和事件协议 |
| [`@itharbors/ui-cli`](../element/cli/README.md) | [CLI 与本地 MCP](./tooling/cli-mcp.md) | 契约读取、查询、拼装和标准输入输出协议 |

### 3. 工具链与验证指南

| 任务 | 维护入口 | 验证 |
| --- | --- | --- |
| 工作区构建与契约生成 | [构建编排](../scripts/build.js)、[CEM 生成器](../scripts/cem.js)、[蓝图源](../scripts/blueprints-source.js) | [契约测试](../test/cem.spec.js) |
| 调试目录、路由与蓝图舞台 | [预览服务与运行行为](./tooling/preview.md) | [浏览器用例](../test/browser.e2e.js) |
| 验收发布包、框架接入与设备交互 | [消费与发布前复测指南](./guides/verification.md) | [离线安装](../scripts/test-packages.js)、[多浏览器入口](../scripts/test-browser.js) |
| 维护文档 | [检查脚本](../scripts/check-docs.js) | [回归测试](../test/check-docs.test.js)、[CI](../.github/workflows/ci.yaml) |

<a id="3-演进规划与竞品对标-roadmap"></a>

### 4. 演进与历史

[路线图与历史复盘](./roadmap/evolution.md)区分旧版本技术债、已交付能力和候选方案。历史尺寸和测试数仅代表当期结果。现行接口以对应主文档为准。

- `97e4ab9` 将 `element/graph/design/event.md` 收入 `docs/components/graph-events.md`。Graph 两页保持原路径并互链。
- 从 `2c38f1f` 基线整理时，保留 `architecture/preview-site.md` 的设计与图片，运行细节归入 `tooling/preview.md`。原 `architecture/composition.md` 的消费验证和发布前复测章节保留跳转，正文归入 `guides/verification.md`。保留 Tree、Graph 的 `README.MD` 大小写。

## 设计文档维护准则

1. **先定归属。** 公共标签、属性、方法、部件、插槽、事件载荷、渲染管线或体积预算改变时，先改主文档，同一变更更新实现与测试。跨包约束写一次，其他页面相对链接引用。根 README、AGENTS 和包 README 只提供必要入口、用法与护栏。禁止在子包另建 `design/`。生成契约用 `npm run build` 或 `npm run cem` 更新，禁止手改。
2. **新增页面。** 在对应分区使用小写英文短横线文件名 `topic-name.md`。首行写一级标题，空一行，在第 3、4 行分别写 `- **设计状态**：现行` 和 `- **归属**：模块或工具链`，再写正文。本页免填元数据。双语 README 保持文档入口一致。每页在上方分区直接索引一次，包入口与同一行的主文档互相对应。图片放在 `assets/`，用相对路径引用。
3. **方案流转。** 现行规范中的目标明确标注为待实现。阶段计划用 `roadmap/evolution.md`（状态为「规划」）。独立新方案放 `roadmap/<topic>.md`（「提案」），写明问题、边界、备选、验证方法和决策。部分落地时将已实现部分纳入主文档，余项留在方案或路线图。
4. **归档与迁移。** 方案落地、被替代或终止后，将决策记录移至 `archive/YYYY-MM-DD-<topic>.md`，状态改为「已归档」，保留归属，写明 `- **归档原因**：…` 和 `- **去向**：` 后的现行主文档链接或「终止」。在「演进与历史」直接索引并记录原路径、日期和去向。首次归档时再建目录。同步修复入链，已对外引用的路径和锚点保留有上下文的迁移说明。历史材料不定义现行契约。

### 本地检查

在仓库根运行 `pnpm check:docs` 或 `npm run check:docs`，无需安装依赖或构建。`pnpm-workspace.yaml` 对齐 npm 的 `element/*`，关闭 pnpm 运行脚本前的自动安装。构建、开发和 CI 仍使用 npm 工作区。运行 `node --test test/check-docs.test.js` 复测规则。检查范围包括本目录、双语 README、AGENTS 和子包入口。使用行内或引用式相对链接、ATX 标题（以 `#` 开头）和显式 HTML 锚点。源码可用 `#L10` 或 `#L10-L20` 指向具体行。外部 URL 不联网检查。行为、译文语义与目标是否已交付仍需对照源码、导出和测试核查。
