# CLI 与本地 MCP

- **设计状态**：现行
- **归属**：cli

[`@itharbors/ui-cli`](../../element/cli/package.json) 发布 `itharbors-ui`、编译后的 Node 模块和 `data/` 快照。以下示例使用构建后的工作区命令。在应用中可用 `npx @itharbors/ui-cli` 替代 `npx itharbors-ui`。需要确认版本或支持范围时，先看 `manifest --json` 的 `contractResolution`、`inventory` 和 `mcp`。

## 契约来源

[加载器](../../element/cli/source/store.ts)先读取包内三份快照。从当前目录或 `--dir` 向上找第一个符合条件的目录，同层优先识别 UI 工作区。到达系统临时目录根或文件系统根时停止。

| 来源 | 生效范围 |
| --- | --- |
| `local-workspace` | 找到包名为 `@itharbors/ui` 且有完整三份契约的工作区，直接使用其根 CEM、蓝图和 llms.txt |
| `local-node_modules` | 从安装包 CEM 按标签覆盖查询用的元素声明，记录探测到的版本。原始 CEM 资源、令牌、蓝图和 llms.txt 仍来自快照 |
| `bundled-snapshot` | 没有工作区或可覆盖的本地声明时使用包内快照 |

修改 [蓝图模板](../../scripts/blueprints-source.js)或[拼装器](../../element/cli/source/assemble.ts)后运行 `npm run build`，同步编译 CLI、生成预览模块和快照。仅执行 `npm run cem` 不编译 CLI。详见[构建管线](../architecture/overview.md)。

## 命令与工具对应

| [CLI](../../element/cli/source/cli.ts) | [MCP 工具](../../element/cli/source/manifest.ts) | 用途与参数 |
| --- | --- | --- |
| `search <query> --limit 10` | `ui_search` | 双语关键词检索，传 `query`、可选 `limit` |
| `component v-input`（别名 `inspect`） | `ui_get_component` | `tagOrName` 可用完整或短标签名 |
| `tokens`、`themes` | `ui_get_tokens` | 可按 `category` 过滤令牌，结果含皮肤信息 |
| `blueprint` | `ui_list_blueprints` | 列出目录摘要 |
| `blueprint <id> ...` | `ui_get_blueprint` | 返回单条蓝图或按顺序拼装的 HTML，见下表 |
| `build "<intent>"` | `ui_compose_kit` | 按中英文 `intent` 匹配主蓝图和推荐导入，支持 `skin`、`density`，完整代码在 `starterCode` |

`manifest` 描述能力。`init --dir <app> --files AGENTS.md --skin ide` 会写入目标项目，按[受管标记块](../../element/cli/source/init.ts)新增或更新护栏。两者均无同名 MCP 工具。

`init` 会按解析后的绝对路径去重，先读取所有目标并检查受管标记。任何文件出现单边标记、顺序颠倒或重复标记都会在写入前报错。修正标记后可用相同参数重试。没有标记时新建文件或追加区块，已有成对标记时保留块外内容。结果按文件报告 `created`、`appended`、`updated` 或 `unchanged`。预检通过后逐文件写入，若写盘中途失败，已写文件不会回滚。排除故障后重跑可跳过内容未变的文件。

## 单条蓝图和拼装

```sh
npx itharbors-ui blueprint tab-panels --density compact --json
npx itharbors-ui blueprint tab-panels textarea-field textarea-field --layout grid --json
npx itharbors-ui build "标签页" --density comfortable --json
```

| 结果 | CLI 条件 | `ui_get_blueprint` 的 arguments |
| --- | --- | --- |
| 蓝图对象，含 `id` 和 `code` | 一个 ID，省略 `--layout` | `{"id":"tab-panels","density":"compact"}` |
| 拼装对象，含 `ids`、`layout`、`density`、`code` | 多个 ID 或显式给出 `--layout` | `{"id":"tab-panels","additionalIds":["textarea-field","textarea-field"],"layout":"grid"}` |

MCP 只要提供 `layout` 或 `additionalIds`（含空数组）就进入拼装分支。顺序和重复实例保留，布局默认 `stack`，可选 `grid`。只有八套 `Composition` 支持拼装和 `auto / compact / comfortable` 密度。五套编辑器蓝图可单独取用，指定密度会报错。`build` 按主蓝图返回套件，`--skin` 改变推荐皮肤，只有支持密度的主蓝图会重写模板中的皮肤属性。详见[组合规则](../architecture/composition.md#拼装独立蓝图)。

## 标准输入输出

运行 `npx itharbors-ui mcp`，通过 JSON-RPC 2.0 的 `initialize`、`tools/list`、`tools/call` 使用工具。[服务端](../../element/cli/source/mcp.ts)支持换行分隔 JSON 与按 UTF-8 字节计数的 `Content-Length` 帧。工具返回的对象在 `result.structuredContent`，同一内容的 JSON 文本在 `result.content[0].text`。用 `resources/list` 与 `resources/read` 读取 `ui://contract/llms.txt`、`ui://contract/custom-elements.json`、`ui://contract/blueprints.json`。

本服务在 `initialize` 时原样接受 `2025-06-18`、`2025-03-26` 和 `2024-11-05`。请求缺少版本或指定未知版本时返回 `2024-11-05`，客户端应检查协商结果。通知没有响应。

客户端先检查顶层 `error`。未知工具或资源返回 JSON-RPC `error.code = -32602`。拿到 `result` 后再检查 `result.isError`，例如 `ui_search` 缺少 `query` 时该字段为 `true`。握手、双帧、密度与重复拼装见 [CLI 回归测试](../../element/cli/test/base.spec.js)。
