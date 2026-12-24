'use strict';

import { AGENTS_MARKER_END, AGENTS_MARKER_START } from './init';
import type { ContractStore } from './types';

const density = {
    type: 'string',
    enum: ['auto', 'compact', 'comfortable'],
    description: 'Optional local spacing for Composition blueprints only.',
};

export const MCP_TOOL_DEFINITIONS = [
    {
        name: 'ui_search',
        description:
            'Weighted bilingual (English & Chinese) keyword + synonym search across all 15 @itharbors/ui <v-*> custom elements, 30 --ui-* CSS tokens, 4 skin presets, and 13 UI blueprints.',
        inputSchema: {
            type: 'object',
            properties: {
                query: {
                    type: 'string',
                    description: 'Search query in English or Chinese (e.g. "scrub number", "tree graph", "悬浮命令面板").',
                },
                limit: {
                    type: 'number',
                    description: 'Maximum number of ranked hits to return (default: 25).',
                },
            },
            required: ['query'],
        },
    },
    {
        name: 'ui_get_component',
        description:
            'Retrieve the complete AST-verified Custom Elements Manifest contract for a <v-*> element (import paths, Gzip size, focus model, attributes, JS properties/methods, ::part() / exportparts, slots, reflected states, events, and guardrails).',
        inputSchema: {
            type: 'object',
            properties: {
                tagOrName: {
                    type: 'string',
                    description: 'Tag name or short name, e.g. "v-button", "button", "v-tree", or "v-graph".',
                },
            },
            required: ['tagOrName'],
        },
    },
    {
        name: 'ui_get_tokens',
        description:
            'Retrieve all 30 --ui-* Light/Dark CSS design tokens, the 3-tier @layer cascade contract (ui-base < ui-themes < unlayered app CSS), and @itharbors/ui-themes pluggable skins.',
        inputSchema: {
            type: 'object',
            properties: {
                category: {
                    type: 'string',
                    description: 'Optional token category filter: "color", "border", "contrast", or "metric".',
                },
            },
        },
    },
    {
        name: 'ui_list_blueprints',
        description:
            'List all 13 domain composition blueprints for Web IDEs, property inspectors, tree-graph synchronization, floating Top-Layer command toolbars, flowchart/UML JSON modelers, feedback, filters, fields, popups, split panes, confirmation, toggle toolbars and tabs.',
        inputSchema: {
            type: 'object',
            properties: {},
        },
    },
    {
        name: 'ui_get_blueprint',
        description:
            'Retrieve full metadata, packages, element roles, Web Components guardrails, and standalone runnable HTML + ESM template code for a specific blueprint ID.',
        inputSchema: {
            type: 'object',
            properties: {
                density,
                additionalIds: { type: 'array', items: { type: 'string' }, description: 'Append Composition IDs in order. Repeats allowed.' },
                layout: { type: 'string', enum: ['stack', 'grid'], description: 'Composition layout. Defaults to stack.' },
                id: {
                    type: 'string',
                    description:
                        'Blueprint ID: "ide-workbench-shell", "property-inspector", "tree-graph-sync", "floating-command-toolbar", "schema-flow-builder", "status-feedback", "segmented-filter", "textarea-field", "popup-controls", "split-layout", "confirm-copy", "toggle-toolbar", or "tab-panels".',
                },
            },
            required: ['id'],
        },
    },
    {
        name: 'ui_compose_kit',
        description:
            'Natural-language Composition Kit generator (supports English & Chinese intents). Matches the optimal blueprint, skin preset, npm imports, <v-*> element responsibilities, and tailored Web Components guardrails.',
        inputSchema: {
            type: 'object',
            properties: {
                density,
                intent: {
                    type: 'string',
                    description:
                        'Natural-language UI requirement (e.g. "IDE inspector with tree and node graph" or "带大纲树与属性检查器的节点图工作台").',
                },
                skin: {
                    type: 'string',
                    enum: ['ide', 'modern', 'cyber', 'wireframe'],
                    description: 'Optional preferred skin override.',
                },
            },
            required: ['intent'],
        },
    },
];

export const MCP_RESOURCE_DEFINITIONS = [
    {
        uri: 'ui://contract/llms.txt',
        name: '@itharbors/ui LLM Reference (llms.txt)',
        description: 'Single-file high signal-to-noise AI Coding Agent contract covering all 15 <v-*> elements, tokens, guardrails, and 13 blueprints.',
        mimeType: 'text/plain',
    },
    {
        uri: 'ui://contract/custom-elements.json',
        name: '@itharbors/ui Custom Elements Manifest v2.1.0',
        description: 'Standard CEM v2.1.0 JSON generated from TypeScript AST & measured bundle Gzip footprints.',
        mimeType: 'application/json',
    },
    {
        uri: 'ui://contract/blueprints.json',
        name: '@itharbors/ui IDE & Visual Editor Blueprints',
        description: 'Complete metadata, guardrails, and runnable HTML + ESM code for all 13 domain blueprints.',
        mimeType: 'application/json',
    },
];

export function getCliManifest(store: ContractStore) {
    return {
        name: '@itharbors/ui-cli',
        bin: 'itharbors-ui',
        version: store.cliVersion,
        cemSchemaVersion: store.schemaVersion,
        zeroDependencies: true,
        contractResolution: {
            source: store.contractSource,
            cwd: store.cwd,
            detectedVersions: store.detectedVersions,
        },
        inventory: {
            elements: store.elements.length,
            elementTags: store.elements.map((e) => e.tagName),
            tokens: store.tokens.length,
            themes: store.themes.map((t) => t.id),
            blueprints: store.blueprints.map((b) => b.id),
        },
        commands: [
            {
                name: 'search',
                usage: 'itharbors-ui search <query> [--limit <n>] [--json]',
                description: 'Weighted bilingual keyword + synonym search across components, tokens, themes, and blueprints.',
                returns: '{ query, tokens, expandedTerms, totalHits, counts, results[] }',
            },
            {
                name: 'component',
                aliases: ['inspect'],
                usage: 'itharbors-ui component <tag-or-name> [--json]',
                description: 'Inspect complete contract of a <v-*> custom element (accepts "v-button" or "button").',
                returns: 'ComponentContract (imports, bundleSize, focusModel, attributes, properties, methods, parts, slots, reflectedStates, events, guardrails)',
            },
            {
                name: 'tokens',
                usage: 'itharbors-ui tokens [--category color|border|contrast|metric] [--json]',
                description: 'List --ui-* Light/Dark CSS tokens and @layer cascade contract.',
                returns: '{ totalTokens, cascadeOrder, staticCssImport, runtimeThemeApi, tokens[] }',
            },
            {
                name: 'themes',
                usage: 'itharbors-ui themes [--json]',
                description: 'List pluggable @itharbors/ui-themes skins (wireframe, ide, modern, cyber) and usage modes.',
                returns: '{ package, cascadeOrder, usageModes, htmlAttribute, themes[] }',
            },
            {
                name: 'blueprint',
                aliases: ['blueprints'],
                usage: 'itharbors-ui blueprint [id ...] [--layout stack|grid] [--density auto|compact|comfortable] [--json]',
                description: 'List all 13 domain blueprints or inspect a specific blueprint including runnable HTML + ESM code.',
                returns: 'BlueprintSummary[] | BlueprintContract | Assembly',
            },
            {
                name: 'build',
                aliases: ['compose'],
                usage: 'itharbors-ui build "<intent>" [--skin ide|modern|cyber|wireframe] [--density auto|compact|comfortable] [--json]',
                description: 'Generate a structured Composition Kit from natural-language English or Chinese requirements.',
                returns: 'CompositionKit (primaryBlueprint, recommendedSkin, packages, imports, elements[], guardrails[], starterCode)',
            },
            {
                name: 'init',
                usage: 'itharbors-ui init [--dir <targetDir>] [--files AGENTS.md] [--skin ide|modern|cyber|wireframe] [--json]',
                description: `Idempotently inject or update managed ${AGENTS_MARKER_START} ... ${AGENTS_MARKER_END} guardrails without touching user content outside markers.`,
                returns: '{ targetDir, skin, markers, files[] }',
            },
            {
                name: 'manifest',
                usage: 'itharbors-ui manifest [--json]',
                description: 'Output self-describing CLI & MCP capability manifest.',
                returns: 'CliManifest',
            },
            {
                name: 'mcp',
                usage: 'itharbors-ui mcp [--dir <targetDir>]',
                description: 'Start local stdio Model Context Protocol (MCP, JSON-RPC 2.0) server supporting both NDJSON and Content-Length framing.',
                returns: 'JSON-RPC 2.0 stdio stream',
            },
        ],
        mcp: {
            transport: 'stdio',
            framing: ['ndjson (newline-delimited JSON-RPC 2.0)', 'Content-Length header framing'],
            tools: MCP_TOOL_DEFINITIONS,
            resources: MCP_RESOURCE_DEFINITIONS,
        },
    };
}
