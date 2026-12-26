# `@itharbors/ui-cli`

Zero-dependency Agent-Ready CLI (`itharbors-ui`) and local `stdio` Model Context Protocol (MCP) Server for `@itharbors/ui`.

- **Architecture & SSOT Documentation**: [`../../docs/README.md`](../../docs/README.md) · [CLI and MCP](../../docs/tooling/cli-mcp.md)
- **AI & Engineering Guardrails**: [`../../AGENTS.md`](../../AGENTS.md)

## Quick Commands

```bash
itharbors-ui search "tree graph" [--json]
itharbors-ui component v-number [--json]
itharbors-ui tokens [--json]
itharbors-ui themes [--json]
itharbors-ui blueprint [id ...] [--layout stack|grid] [--density auto|compact|comfortable] [--json]
itharbors-ui build "<intent>" [--skin ide] [--density compact] [--json]
itharbors-ui init [--dir .] [--files AGENTS.md] [--skin ide] [--json]
itharbors-ui manifest [--json]
itharbors-ui mcp [--dir .]
```

Only Composition recipes support layout and density. Try `itharbors-ui blueprint tab-panels textarea-field --layout grid --json`. The `init` command writes a managed guardrails block to the target project.
