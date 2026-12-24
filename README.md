# `@itharbors/ui`

[![CI Status](https://github.com/itharbors/ui/actions/workflows/ci.yaml/badge.svg)](https://github.com/itharbors/ui/actions/workflows/ci.yaml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
![TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6.svg)
![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-success.svg)

[English](./README.md) · [简体中文](./README.zh-CN.md) · [AI & Dev Guardrails (`AGENTS.md`)](./AGENTS.md) · [LLM Reference (`llms.txt`)](./llms.txt) · [CEM v2.1.0 (`custom-elements.json`)](./custom-elements.json) · [Blueprints (`blueprints.json`)](./blueprints.json)

**Zero-dependency, framework-agnostic, Skeleton-first (Wireframe Baseline) native Web Components (`<v-*>`) UI framework & heavy interactive engines (`<v-tree>`, `<v-graph>`).**

> **Philosophy — "Frame for UI, Skin by Consumer"**: Components encapsulate the hardest reusable mechanics — semantic DOM anatomy, keyboard/focus state machines, WAI-ARIA roles, Top-Layer viewport-aware positioning, 100k-node virtualized scrolling, and hybrid Canvas/SVG/Shadow-DOM node graphs — while shipping an unobtrusive wireframe baseline that upper-layer apps can freely skin via CSS variables, `::part()`, `<slot>`, or `registerStyle()`.

---

## Workspace Packages (`element/*`)

| Package | Directory | Elements / Scope | Net Gzip (`own` / `+core`) | Budget Gate |
| :--- | :--- | :--- | :--- | :--- |
| `@itharbors/ui-core` | [`element/core`](./element/core) | `BaseElement`, `ShadowCache`, `DataManager`, `registerStyle`, `setTheme`, static `./theme.css` (`0.43 KB`, `@layer ui-base`) | `3.49 KB` | `<= 3.50 KB` |
| `@itharbors/ui-primitives` | [`element/primitives`](./element/primitives) | 10 atomic wireframe UI primitives (`<v-text>` .. `<v-select>`), subpath, `./pure` & `./jsx` exports | `8.65 KB` (`11.44 KB`) | `<= 10.00 KB` |
| `@itharbors/ui-themes` | [`element/themes`](./element/themes) | Pluggable pure-CSS `@layer` skins (`modern.css`, `cyber.css`, flagship `ide.css`, switcher `skins.css`) + `setSkin` | `0.59 KB` (CSS: `0.93 ~ 2.32 KB`) | `<= 1.50 KB` |
| `@itharbors/ui-tree` | [`element/tree`](./element/tree) | `<v-tree>`, `<v-tree-item>` — 100k-row pooled virtual scroll, 1M-px normalization, filter & controlled DnD | `6.06 KB` (`8.93 KB`) | `<= 7.00 KB` |
| `@itharbors/ui-graph` | [`element/graph`](./element/graph) | `<v-graph>`, `<v-graph-node>`, `<v-graph-node-param>` — 3-layer hybrid node canvas, orthogonal/curve links, `flow-chart` & `class-diagram` presets | `15.24 KB` (`18.07 KB`) | `<= 16.50 KB` |
| `@itharbors/ui-cli` | [`element/cli`](./element/cli) | Zero-dependency Agent-Ready CLI (`itharbors-ui`) & local `stdio` MCP Server (`search`, `component`, `blueprint`, `build`, `init`, `mcp`) | Node CLI (`0 deps`) | — |

---

## `@itharbors/ui-primitives` (Batch 1 — 10 Atomic Components)

| Subpath | Tag | Category | Focus Model | Net Gzip | Core Capabilities |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `./text` | `<v-text>` | Display | `Non-Focusable` | `0.60 KB` | Semantic color tokens, size/weight scale, inline `code`, single-line `truncate` |
| `./panel` | `<v-panel>` | Layout | `Non-Focusable` | `0.78 KB` | `header / body / footer` box with auto-hidden empty slots & `padding="none"` bare container |
| `./divider` | `<v-divider>` | Layout | `Non-Focusable` | `0.69 KB` | Horizontal/vertical separator (`role="separator"`), dashed stroke & embedded label |
| `./button` | `<v-button>` | Action | `Host-Focusable` | `1.50 KB` | `Enter`/`Space` activation, `disabled`/`loading` guards & host `<form>` `submit`/`reset` |
| `./input` | `<v-input>` | Form 4A | `Delegated-Focus` | `1.49 KB` | Controlled/uncontrolled value sync, `prefix`/`suffix` slots, `clearable` & state reflection |
| `./number` | `<v-number>` | Form 4A | `Delegated-Focus` | `2.00 KB` | Float-safe `min/max/step/precision`, arrow/button stepping & horizontal `prefix` `scrub` drag |
| `./checkbox` | `<v-checkbox>` | Form 4B | `Host-Focusable` | `1.10 KB` | Tri-state (`checked` / `indeterminate`), `Space` toggle & `aria-checked="mixed"` |
| `./switch` | `<v-switch>` | Form 4B | `Host-Focusable` | `0.99 KB` | Binary track/thumb switch (`role="switch"`) with `Space` & `Enter` keyboard toggle |
| `./popup` | `<v-popup>` | Overlay | `Non-Focusable` | `1.85 KB` | Zero-dep anchor positioning, Top-Layer `popover="manual"` escape, auto `flip` & `shift` |
| `./select` | `<v-select>` | Form 4B | `Host-Focusable` | `2.49 KB` | Combobox/listbox built on `<v-popup>`, declarative `<option>` or JS `options`, full keyboard nav |

### Three Import Granularities

```ts
// 1. Subpath on-demand auto-registration (Recommended for production apps)
import '@itharbors/ui-primitives/button';
import '@itharbors/ui-primitives/select';

// 2. Side-effect-free pure classes & explicit registration (100% Tree-shakeable in ESM & CJS, ideal for subclassing)
import { ButtonElement, defineButton } from '@itharbors/ui-primitives/pure';
defineButton();

// 3. Full convenience entry (Registers all 10 primitives at once for prototypes / workbenches)
import '@itharbors/ui-primitives';
```

---

## 4-Layer Open Styling Contract

Never attempt to pierce Shadow DOM with external descendant selectors. Customize any component cleanly across four progressive layers (see [`docs/architecture/styling-contract.md`](./docs/architecture/styling-contract.md)):

1. **Layer 1 — `--ui-*` CSS Design Tokens**: Override `--ui-color-*`, `--ui-radius`, `--ui-font-size`, `--ui-line-height` globally or per subtree, and switch Light/Dark themes at runtime via `setTheme('light' | 'dark')` from `@itharbors/ui-core`.
2. **Layer 2 — Standard `::part()`, `exportparts` & Host Reflected States**: Target exposed semantic parts (`base`, `input`, `trigger`, `control`, `track`, `thumb`, `popup`, `option`, `header`, `body`, `footer`) combined with reflected host state attributes (`[focused]`, `[active]`, `[disabled]`, `[readonly]`, `[checked]`, `[indeterminate]`, `[open]`, `[invalid]`, `[loading]`, `[filled]`/`[empty]`):
   ```css
   v-button::part(base) {
     border-radius: 999px;
     font-weight: 600;
   }
   v-input[focused]::part(base),
   v-select[open]::part(trigger) {
     border-color: #6366f1;
     box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
   }
   ```
3. **Layer 3 — Named `<slot>` Projection & Declarative Templates**: Project custom icons, prefix/suffix badges, panel headers, `<v-tree-item>` custom row templates (`registerUpdateItem`), or `<v-graph>` custom node/line renderers (`registerNode` / `registerLine`) while keeping slotted nodes in your own CSS scope.
4. **Layer 4 — Constructable Stylesheet Escape Hatch**: Inject `CSSStyleSheet` rules into Shadow DOM via `$el.registerStyle(cssText)` (per-instance) or `ElementClass.registerClassStyle(cssText)` (class-wide).

### Pluggable Pure-CSS Skins (`@itharbors/ui-themes`) & SSR Zero-FOUC Tokens

```ts
// Option A: Single-skin zero-attribute import (applies immediately + supports Light/Dark)
import '@itharbors/ui-core/theme.css';   // Optional SSR / static <head> zero-FOUC tokens
import '@itharbors/ui-themes/ide.css';   // High-density Web IDE / Inspector skin (or modern.css / cyber.css)

// Option B: Multi-skin dynamic runtime switching via data-ui-skin="wireframe|modern|cyber|ide"
import '@itharbors/ui-themes/skins.css';
import { setSkin } from '@itharbors/ui-themes';
setSkin('ide');
```

---

## IDE & Editor Blueprints + Agent-Ready CLI / MCP (`@itharbors/ui-cli`)

[`blueprints.json`](./blueprints.json) ships **13 runnable UI compositions** built strictly on the 15 registered `<v-*>` elements and `@itharbors/ui-themes` (all mounted live at `http://localhost:4000/#/blueprints`):

- **`ide-workbench-shell`**: Three-Column Web IDE Workbench (Left `<v-tree>` explorer + Center `<v-graph>` canvas & toolbar + Right `<v-panel>` synchronized inspector).
- **`property-inspector`**: Precision Property Inspector (`<v-panel>` + `<v-divider>` groups, `<v-number scrub>` axis drag-scrubbing, `<v-input clearable>` `[invalid]` validation, `<v-select>`, `<v-switch>`, `<v-checkbox>`).
- **`tree-graph-sync`**: Bidirectional Outline Tree & Node Graph Sync (`<v-tree selection-mode="multiple" draggable-items>` filter/DnD + `<v-graph auto-delete>` controlled `node-connected` & `fitView`).
- **`floating-command-toolbar`**: Top-Layer Floating Command Palette (`<v-popup>` `popover="manual"` escaping `overflow: hidden` + `<v-input type="search" clearable>` + `<v-button>` action dispatch).
- **`schema-flow-builder`**: Visual Flowchart / UML Class Diagram Modeler (`flow-chart` & `class-diagram` presets + `exportGraph()` / `importGraph()` JSON loop + `setTheme` / `setSkin`).
- **`status-feedback` · `segmented-filter` · `textarea-field`** — Status feedback, segmented filters and multiline fields. See [composition guidelines](docs/architecture/composition.md).
- **`toggle-toolbar` · `tab-panels`** — Tabs and toggle toolbars share keyboard navigation.
- **`popup-controls` · `split-layout` · `confirm-copy`** — Popup controls, resizable panes, native confirmation and clipboard feedback.

Use the optional [layout CSS](./docs/architecture/composition.md) for rows, stacks and responsive grids. Try `npx @itharbors/ui-cli blueprint tab-panels --density compact --json`.

Combine recipes at `#/blueprints` or run `npx @itharbors/ui-cli blueprint tab-panels textarea-field --layout grid --json`. Repeated IDs create independent instances.

### Zero-Dependency CLI & Local `stdio` MCP Server

```bash
# Search components, --ui-* tokens, skins & blueprints (English or Chinese)
npx @itharbors/ui-cli search "scrub number" --json
npx @itharbors/ui-cli component v-graph --json
npx @itharbors/ui-cli blueprint ide-workbench-shell

# Natural-language Composition Kit generator (EN / ZH)
npx @itharbors/ui-cli build "IDE inspector with tree and node graph" --json

# Idempotently inject managed @itharbors/ui guardrails into downstream AGENTS.md
npx @itharbors/ui-cli init --dir ./my-app --skin ide
```

Configure `@itharbors/ui-cli` as a local `stdio` MCP Server in any MCP client (exposing `ui_search`, `ui_get_component`, `ui_get_tokens`, `ui_list_blueprints`, `ui_get_blueprint`, `ui_compose_kit`, and `ui://contract/*` resources):

```json
{
  "mcpServers": {
    "itharbors-ui": {
      "command": "npx",
      "args": ["-y", "@itharbors/ui-cli", "mcp"]
    }
  }
}
```

---

## Quick Start: Build, Local Documentation & Preview Workbench

```bash
# 1. Clone the repository & install workspace dependencies
git clone https://github.com/itharbors/ui.git
cd ui
npm install

# 2. Build all workspace packages (tsc + template/bundle minification + Gzip budget checks)
npm run build

# 3. Launch the local Design System & Interactive Playground (http://localhost:4000)
npm start
# (Alias: `npm run server`, or headless: `NO_OPEN=1 PORT=4000 node ./scripts/server.js`)
```

The local preview site (`scripts/server.js`) serves:
- **Swiss-Blueprint Design System & Playground (`http://localhost:4000/`)**: Driven directly by build-generated CEM (`custom-elements.json`) and [`blueprints.json`](./blueprints.json), featuring global Light/Dark & `@itharbors/ui-themes` skin switcher (`Wireframe` / `Modern` / `Cyber` / `IDE`), **13 live interactive `#/blueprints/<id>` compositions**, live Tab-focus verifier, dedicated Props Inspector + Event Console pages for all 10 primitives, a **3-scenario `<v-tree>` Studio (up to 100,000 virtualized nodes)**, and a **5-scenario `<v-graph>` Studio (up to 1,000 nodes + live JSON import/export)**.
- **Machine-Readable Contract Endpoints**: `/llms.txt`, `/custom-elements.json`, `/blueprints.json`, `/primitives/custom-elements.json`, `/tree/custom-elements.json`, `/graph/custom-elements.json`.
- **Standalone Example Pages**: `/primitives/gallery.html`, `/primitives/wireframe-graph.html`, `/tree/tree.html`, `/tree/custom.html`, `/graph/flow.html`, `/graph/class.html`, `/graph/custom.html`.

### Minimal `<v-graph>` Usage Example

```html
<v-graph auto-delete style="width: 100%; height: 420px;"></v-graph>

<script type="module">
  import '/graph/ui-graph.esm.js';

  const graph = document.querySelector('v-graph');
  const src = graph.addNode({
    type: 'node',
    position: { x: -160, y: 0 },
    details: { title: 'Source', outputs: [{ name: 'out', label: 'stream' }] },
  });
  const sink = graph.addNode({
    type: 'node',
    position: { x: 140, y: 0 },
    details: { title: 'Transform', inputs: [{ name: 'in', label: 'stream' }] },
  });

  graph.addLine({
    type: 'orthogonal',
    details: {},
    input: { node: src, param: 'out' },
    output: { node: sink, param: 'in' },
  });

  graph.addEventListener('node-connected', (e) => graph.addLine(e.detail.line));
</script>
```

---

## Documentation (`docs/` SSOT) & AI Guardrails

The [`docs/`](./docs/README.md) directory is the **Single Source of Truth (SSOT)** for architecture, taxonomy, styling contracts, component specs, and roadmap planning:

- **AI & Developer Guardrails**: [`AGENTS.md`](./AGENTS.md)
- **SSOT Index & Governance**: [`docs/README.md`](./docs/README.md)
- **Architecture & Standards**:
  - [System Architecture & Engineering Conventions](./docs/architecture/overview.md)
  - [Node/Element Taxonomy & Focus Behavioral Matrix](./docs/architecture/taxonomy.md)
  - [4-Layer Open Styling Contract & Bundle Size Budgets](./docs/architecture/styling-contract.md)
  - [Local Preview & Documentation Site Specification](./docs/architecture/preview-site.md)
- **Component Specifications**:
  [`@itharbors/ui-core`](./docs/components/core.md) · [`@itharbors/ui-primitives`](./docs/components/primitives.md) · [`@itharbors/ui-tree`](./docs/components/tree.md) · [`@itharbors/ui-graph` Architecture](./docs/components/graph.md) · [`@itharbors/ui-graph` Data & Events](./docs/components/graph-events.md)
- **Roadmap**: [Competitive Landscape & Evolution Roadmap](./docs/roadmap/evolution.md)

## Testing & CI

```bash
npm test             # Run all Mocha unit & CEM/JSX contract test suites across element/* & test/
npm run test:browser # Run real headless Chromium E2E, 4-layer computed style & keyboard a11y suite
npm run test:packages # Offline installation and export checks for all six tarballs
npx playwright-core install firefox webkit
npm run test:browsers # Run Chromium, Firefox and WebKit after building
npm run ci           # Full install + topology build (with CEM & Gzip budget gates) + unit + browser E2E tests
```

## License

[MIT](./LICENSE)
