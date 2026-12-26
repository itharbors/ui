'use strict';

import * as fs from 'fs';
import * as path from 'path';
import { isValidSkinId } from './store';
import type { ContractStore, InitFileReport, InitResult, SkinId } from './types';

export const AGENTS_MARKER_START = '<!-- @itharbors/ui:agents:start -->';
export const AGENTS_MARKER_END = '<!-- @itharbors/ui:agents:end -->';

export function buildManagedAgentsBlock(store: ContractStore, skin: SkinId): string {
    const skinImportLine =
        skin === 'wireframe'
            ? "import '@itharbors/ui-core/theme.css'; // Wireframe baseline (@layer ui-base)"
            : `import '@itharbors/ui-core/theme.css';\nimport '@itharbors/ui-themes/${skin}.css'; // Default skin: ${skin} (@layer ui-themes.${skin})`;

    const elementRows = store.elements
        .map(
            (el) =>
                `| \`<${el.tagName}>\` | \`${el.imports.subpath}\` | \`${el.focusModel}\` | \`${el.bundleSize.ownGzipKB} KB\` | ${el.summary} |`,
        )
        .join('\n');

    const bpRows = store.blueprints
        .map(
            (bp) =>
                `- \`${bp.id}\` (${bp.titleZh}): ${bp.elements.map((e) => `\`<${e}>\``).join(', ')} — \`npx @itharbors/ui-cli blueprint ${bp.id}\``,
        )
        .join('\n');

    return [
        AGENTS_MARKER_START,
        `## \`@itharbors/ui\` Web Components AI & Engineering Guardrails (Skin: \`${skin}\`)`,
        '',
        '> Managed by `@itharbors/ui-cli` (`itharbors-ui init`). Content outside the `@itharbors/ui:agents` HTML comment markers is never modified.',
        '',
        '### 1. Theme & Component Imports',
        '',
        '```ts',
        skinImportLine,
        "import { setTheme } from '@itharbors/ui-core'; // setTheme('light' | 'dark')",
        "// On-demand primitive subpaths (or pure classes via '@itharbors/ui-primitives/pure'):",
        "import '@itharbors/ui-primitives/button';",
        "import '@itharbors/ui-tree';",
        "import '@itharbors/ui-graph';",
        '```',
        '',
        '### 2. Mandatory Web Components Guardrails',
        '',
        '1. **NEVER pierce Shadow DOM**: Selectors such as `v-button div`, `v-input input`, or `/deep/` fail 100%. Customize strictly via the **4-Layer Open Styling Contract**:',
        '   - **Layer 1 (`--ui-*` CSS Tokens)**: Override `--ui-color-*`, `--ui-radius`, `--ui-font-size`, `--ui-line-height` in unlayered CSS (`ui-base < ui-themes < unlayered app CSS`).',
        '   - **Layer 2 (`::part()` + Reflected Host States)**: Style exposed parts (`v-button::part(base)`, `v-input[focused]::part(base)`, `v-select[open]::part(trigger)`).',
        '   - **Layer 3 (`<slot>` & Templates)**: Project `slot="prefix|suffix|header|footer|anchor"`, `<v-select>` `<option>`, `<v-tree>` `registerUpdateItem`, or `<v-graph>` `registerNode` / `registerLine`.',
        '   - **Layer 4 (`registerStyle`)**: `$el.registerStyle(cssText)` or `ElementClass.registerClassStyle(cssText)`.',
        '2. **Attributes vs JS DOM Properties**:',
        '   - Pass scalar strings/booleans via HTML Attributes (`variant="solid"`, `clearable`, `scrub`, `selection-mode="multiple"`, `auto-delete`). **NEVER** `JSON.stringify` arrays/objects into attributes.',
        '   - Pass structured data via JS Properties/Methods: `$input.value`, `$number.value`, `$select.setOptions(list)`, `$tree.setTreeData(tree)`, `$graph.importGraph(data)`.',
        '3. **Events & `<v-graph>` Non-Bubbling Host Isolation**:',
        '   - Read payloads from `event.detail` (`e.detail.value`, `e.detail.checked`, `e.detail.selectedIds`). Programmatic property updates are silent and never misfire user `change` events.',
        '   - **All `<v-graph>` events use `bubbles: false`** and fire directly on `<v-graph>`. Always bind `$graph.addEventListener(...)` directly (no ancestor delegation).',
        '   - **Controlled Intents**: Commit `<v-graph>` `node-connected` via `$graph.addLine(e.detail.line)`; commit `<v-tree>` `item-drop` by reordering data and calling `$tree.setTreeData(nextTree)`.',
        '',
        '### 3. Registered `<v-*>` Custom Elements (15 Only — Do Not Invent Unlisted Tags)',
        '',
        '| Tag | Import Subpath | Focus Model | Net Gzip | Core Capability |',
        '| :--- | :--- | :--- | :--- | :--- |',
        elementRows,
        '',
        '### 4. Domain Blueprints & Agent CLI / MCP Lookup',
        '',
        bpRows,
        '',
        '- **CLI Queries**: `npx @itharbors/ui-cli search "<query>" --json` · `npx @itharbors/ui-cli component <tag> --json` · `npx @itharbors/ui-cli build "<intent>" --json`',
        '- **Local stdio MCP Server**: `npx @itharbors/ui-cli mcp` (exposes `ui_search`, `ui_get_component`, `ui_get_tokens`, `ui_list_blueprints`, `ui_get_blueprint`, `ui_compose_kit` and `ui://contract/*` resources).',
        AGENTS_MARKER_END,
    ].join('\n');
}

export function upsertManagedBlockInText(
    existingContent: string | null,
    managedBlock: string,
): { nextContent: string; action: 'created' | 'appended' | 'updated' | 'unchanged' } {
    if (existingContent === null) {
        return {
            nextContent: `${managedBlock}\n`,
            action: 'created',
        };
    }

    const startIdx = existingContent.indexOf(AGENTS_MARKER_START);
    const endIdx = existingContent.indexOf(AGENTS_MARKER_END);

    if (startIdx !== -1 && endIdx === -1) {
        throw new Error(
            `Found start marker "${AGENTS_MARKER_START}" without matching end marker "${AGENTS_MARKER_END}". Refusing to modify file to protect user content.`,
        );
    }
    if (startIdx === -1 && endIdx !== -1) {
        throw new Error(
            `Found end marker "${AGENTS_MARKER_END}" without matching start marker "${AGENTS_MARKER_START}". Refusing to modify file to protect user content.`,
        );
    }
    if (startIdx !== -1 && endIdx < startIdx) {
        throw new Error('Malformed @itharbors/ui:agents markers (end marker precedes start marker).');
    }

    if (startIdx !== existingContent.lastIndexOf(AGENTS_MARKER_START) ||
        endIdx !== existingContent.lastIndexOf(AGENTS_MARKER_END)) {
        throw new Error('Duplicate @itharbors/ui:agents markers. Expected a single managed block.');
    }

    if (startIdx !== -1 && endIdx !== -1) {
        const before = existingContent.slice(0, startIdx);
        const after = existingContent.slice(endIdx + AGENTS_MARKER_END.length);
        const nextContent = `${before}${managedBlock}${after}`;
        if (nextContent === existingContent) {
            return { nextContent: existingContent, action: 'unchanged' };
        }
        return { nextContent, action: 'updated' };
    }

    // No markers present yet: append cleanly while preserving 100% of existing user content
    if (existingContent.length === 0) {
        return {
            nextContent: `${managedBlock}\n`,
            action: 'appended',
        };
    }

    const separator = existingContent.endsWith('\n\n')
        ? ''
        : existingContent.endsWith('\n')
          ? '\n'
          : '\n\n';
    return {
        nextContent: `${existingContent}${separator}${managedBlock}\n`,
        action: 'appended',
    };
}

export function initAgentsFiles(
    store: ContractStore,
    options: { dir?: string; files?: string[]; skin?: string } = {},
): InitResult {
    const targetDir = path.resolve(options.dir || store.cwd || process.cwd());
    const skin: SkinId = isValidSkinId(options.skin) ? options.skin : 'ide';
    const rawFiles =
        options.files && options.files.length > 0
            ? options.files.flatMap((f) => f.split(',')).map((s) => s.trim()).filter(Boolean)
            : ['AGENTS.md'];

    const managedBlock = buildManagedAgentsBlock(store, skin);
    // Preflight every managed block before writing any file.
    const files = new Set(rawFiles.map(rel => path.resolve(targetDir, rel)));
    const plans = Array.from(files, absFile => {
        const exists = fs.existsSync(absFile);
        const existing = exists ? fs.readFileSync(absFile, 'utf8') : null;
        return { absFile, ...upsertManagedBlockInText(existing, managedBlock) };
    });
    const reports: InitFileReport[] = [];
    for (const { absFile, nextContent, action } of plans) {
        if (action !== 'unchanged') {
            fs.mkdirSync(path.dirname(absFile), { recursive: true });
            fs.writeFileSync(absFile, nextContent, 'utf8');
        }

        reports.push({
            file: absFile,
            relativePath: path.relative(targetDir, absFile),
            action,
            skin,
        });
    }

    return {
        targetDir,
        skin,
        markers: {
            start: AGENTS_MARKER_START,
            end: AGENTS_MARKER_END,
        },
        files: reports,
    };
}
