'use strict';

import { initAgentsFiles } from './init';
import { getCliManifest } from './manifest';
import { startMcpServer } from './mcp';
import { assembleBlueprints } from './assemble';
import { applyDensity, composeKit, searchAll } from './search';
import {
    getBlueprint,
    getComponentContract,
    getThemesContract,
    getTokensContract,
    isValidSkinId,
    listBlueprints,
    loadContractStore,
    suggestClosestComponents,
} from './store';
import type { ComponentContract, CompositionKit } from './types';

export interface CliIo {
    stdout: (text: string) => void;
    stderr: (text: string) => void;
    cwd?: string;
}

interface ParsedArgs {
    positionals: string[];
    flags: Record<string, string | boolean>;
}

export function parseCliArgs(argv: string[]): ParsedArgs {
    const positionals: string[] = [];
    const flags: Record<string, string | boolean> = {};
    const booleanFlags = new Set(['json', 'help', 'h', 'version', 'v']);

    let i = 0;
    while (i < argv.length) {
        const arg = argv[i];
        if (arg === '--') {
            positionals.push(...argv.slice(i + 1));
            break;
        }
        if (arg.startsWith('--')) {
            const eqIdx = arg.indexOf('=');
            if (eqIdx !== -1) {
                const key = arg.slice(2, eqIdx);
                const val = arg.slice(eqIdx + 1);
                flags[key] = val === 'true' ? true : val === 'false' ? false : val;
            } else {
                const key = arg.slice(2);
                if (booleanFlags.has(key) || i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
                    flags[key] = true;
                } else {
                    flags[key] = argv[i + 1];
                    i += 1;
                }
            }
        } else if (arg.startsWith('-') && arg.length > 1) {
            const shortKey = arg.slice(1);
            if (booleanFlags.has(shortKey) || i + 1 >= argv.length || argv[i + 1].startsWith('-')) {
                flags[shortKey] = true;
            } else {
                flags[shortKey] = argv[i + 1];
                i += 1;
            }
        } else {
            positionals.push(arg);
        }
        i += 1;
    }

    return { positionals, flags };
}

function formatHelp(version: string): string {
    return [
        `@itharbors/ui-cli v${version} — Zero-Dependency Agent-Ready CLI & Local MCP Server`,
        '',
        'Usage:',
        '  itharbors-ui <command> [options]',
        '',
        'Commands:',
        '  search <query> [--limit <n>] [--json]           Search 15 elements, 30 tokens, 4 skins & 13 blueprints',
        '  component <tag-or-name> [--json]                Inspect a <v-*> element contract (alias: inspect)',
        '  tokens [--category <cat>] [--json]              Inspect --ui-* Light/Dark tokens & @layer cascade',
        '  themes [--json]                                 Inspect @itharbors/ui-themes skins & setSkin() usage',
        '  blueprint [id ...] [--layout stack|grid] [--density <mode>] [--json]      List all blueprints or output runnable HTML + ESM code',
        '  build "<intent>" [--skin <skin>] [--density <mode>] [--json]  Generate a natural-language Composition Kit (EN / ZH)',
        '  --density auto|compact|comfortable              Set spacing for Composition blueprints',
        '  init [--dir <dir>] [--files AGENTS.md] [--skin ide|modern|cyber|wireframe] [--json]',
        '                                                  Safely inject/update managed @itharbors/ui guardrails',
        '  manifest [--json]                               Output full CLI & MCP self-describing capability schema',
        '  mcp [--dir <dir>]                               Start local stdio MCP (JSON-RPC 2.0) contract server',
        '',
        'Global Options:',
        '  --json                                          Emit deterministic machine-readable JSON',
        '  --dir <path>                                    Target project directory for local version resolution',
        '  -v, --version                                   Print CLI version',
        '  -h, --help                                      Print help guide',
        '',
    ].join('\n');
}

function formatComponentHuman(comp: ComponentContract): string {
    const lines = [
        `<${comp.tagName}> (${comp.className}) — ${comp.package}`,
        `Category: ${comp.category} | Focus Model: ${comp.focusModel} | Net Gzip: ${comp.bundleSize.ownGzipKB} KB (budget <= ${comp.bundleSize.budgetGzipKB} KB)`,
        `Import:   import '${comp.imports.subpath}';${comp.imports.pure ? ` | Pure: ${comp.imports.pure};` : ''}`,
        `Summary:  ${comp.summary}`,
        '',
    ];

    if (comp.attributes.length > 0) {
        lines.push('Attributes:');
        for (const a of comp.attributes) {
            lines.push(`  - ${a.name}: ${a.type}${a.default ? ` = ${a.default}` : ''}${a.description ? ` — ${a.description}` : ''}`);
        }
    }

    if (comp.properties.length > 0) {
        lines.push('JS Properties:');
        for (const p of comp.properties) {
            lines.push(`  - ${p.name}: ${p.type}${p.readonly ? ' (readonly)' : ''}`);
        }
    }

    const ownMethods = comp.methods.filter((m) => !m.inheritedFrom);
    if (ownMethods.length > 0) {
        lines.push('Methods:');
        for (const m of ownMethods) {
            lines.push(`  - ${m.signature || m.name}`);
        }
    }

    if (comp.parts.length > 0) {
        lines.push(
            `CSS ::part(): ${comp.parts.map((p) => (p.exported ? `${p.name} (exportparts)` : p.name)).join(', ')}`,
        );
    }
    if (comp.slots.length > 0) {
        lines.push(`Slots: ${comp.slots.map((s) => s.displayName).join(', ')}`);
    }
    if (comp.reflectedStates.length > 0) {
        lines.push(`Reflected Host States: ${comp.reflectedStates.map((s) => `[${s}]`).join(', ')}`);
    }
    if (comp.events.length > 0) {
        lines.push('Events:');
        for (const ev of comp.events) {
            lines.push(
                `  - ${ev.name} -> ${ev.detailShape} (bubbles: ${ev.bubbles}${ev.cancelable ? ', cancelable: true' : ''})`,
            );
        }
    }
    lines.push('Guardrails:');
    for (const g of comp.guardrails) {
        lines.push(`  * ${g}`);
    }
    lines.push('');
    return lines.join('\n');
}

function formatCompositionKitHuman(kit: CompositionKit, density?: string | boolean): string {
    const lines = [
        `Composition Kit for: "${kit.intent}"`,
        `Primary Blueprint:   ${kit.primaryBlueprint.id} — ${kit.primaryBlueprint.title} (${kit.primaryBlueprint.titleZh})`,
        `Recommended Skin:    ${kit.recommendedSkin.id} (${kit.recommendedSkin.reason})`,
        `Estimated Net Gzip:  ~${kit.primaryBlueprint.estimatedGzipKB} KB`,
        `Install:             ${kit.installCommand}`,
        '',
        'Imports:',
        ...kit.imports.map((imp) => `  ${imp}`),
        '',
        `Elements (${kit.elements.length}):`,
        ...kit.elements.map((el) => `  - <${el.tagName}> [${el.focusModel}, ${el.ownGzipKB} KB]: ${el.role}`),
        '',
        'Critical Guardrails:',
        ...kit.guardrails.map((g) => `  * ${g}`),
        '',
        `Tip: Run \`itharbors-ui blueprint ${kit.primaryBlueprint.id}${density ? ` --density ${density}` : ''}\` or pass \`--json\` to inspect full starterCode.`,
        '',
    ];
    return lines.join('\n');
}

export async function runCli(argv: string[], customIo?: Partial<CliIo>): Promise<number> {
    const out = customIo?.stdout || ((txt: string) => process.stdout.write(txt));
    const errOut = customIo?.stderr || ((txt: string) => process.stderr.write(txt));

    const { positionals, flags } = parseCliArgs(argv);
    const asJson = Boolean(flags.json);
    const dirOpt = typeof flags.dir === 'string' ? flags.dir : typeof flags.cwd === 'string' ? flags.cwd : customIo?.cwd;

    const store = loadContractStore({ cwd: dirOpt });

    if (flags.version || flags.v) {
        if (asJson) out(JSON.stringify({ name: '@itharbors/ui-cli', version: store.cliVersion }, null, 2) + '\n');
        else out(`${store.cliVersion}\n`);
        return 0;
    }

    const cmd = (positionals[0] || '').toLowerCase();
    const args = positionals.slice(1);

    if (!cmd || flags.help || flags.h || cmd === 'help') {
        out(formatHelp(store.cliVersion));
        return 0;
    }

    const writeJson = (payload: any) => {
        out(JSON.stringify(payload, null, 2) + '\n');
    };

    const writeError = (message: string, extra: Record<string, any> = {}) => {
        if (asJson) {
            out(JSON.stringify({ error: message, ...extra }, null, 2) + '\n');
        } else {
            errOut(`Error: ${message}\n`);
        }
        return 1;
    };

    switch (cmd) {
        case 'mcp': {
            await startMcpServer({ store });
            return 0;
        }

        case 'manifest': {
            const manifest = getCliManifest(store);
            if (asJson) {
                writeJson(manifest);
            } else {
                out(
                    [
                        `${manifest.name} v${manifest.version} (source: ${manifest.contractResolution.source})`,
                        `Inventory: ${manifest.inventory.elements} elements, ${manifest.inventory.tokens} tokens, ${manifest.inventory.themes.length} themes, ${manifest.inventory.blueprints.length} blueprints`,
                        '',
                        'CLI Subcommands:',
                        ...manifest.commands.map((c) => `  - ${c.usage}\n      ${c.description}`),
                        '',
                        `MCP Tools (${manifest.mcp.tools.length}): ${manifest.mcp.tools.map((t) => t.name).join(', ')}`,
                        `MCP Resources (${manifest.mcp.resources.length}): ${manifest.mcp.resources.map((r) => r.uri).join(', ')}`,
                        '',
                    ].join('\n'),
                );
            }
            return 0;
        }

        case 'search': {
            const query = args.join(' ').trim();
            if (!query) {
                return writeError('Missing search query. Usage: itharbors-ui search <query> [--json]');
            }
            const limit = typeof flags.limit === 'string' ? Number(flags.limit) : undefined;
            const result = searchAll(store, query, { limit });
            if (asJson) {
                writeJson(result);
            } else {
                const lines = [
                    `Search "${result.query}" -> ${result.totalHits} hits (components: ${result.counts.component}, blueprints: ${result.counts.blueprint}, themes: ${result.counts.theme}, tokens: ${result.counts.token})`,
                    '',
                    ...result.results.map(
                        (r) =>
                            `  [${r.kind.toUpperCase()}] ${r.id} (score: ${r.score}${r.gzipKB ? `, ${r.gzipKB} KB` : ''})\n    ${r.summary}`,
                    ),
                    '',
                ];
                out(lines.join('\n'));
            }
            return 0;
        }

        case 'component':
        case 'inspect': {
            const target = args[0] || '';
            if (!target) {
                return writeError('Missing element tag or name. Usage: itharbors-ui component <v-tag|name> [--json]');
            }
            const comp = getComponentContract(store, target);
            if (!comp) {
                const suggestions = suggestClosestComponents(store, target);
                return writeError(`Unknown custom element "${target}".`, { suggestions });
            }
            if (asJson) {
                writeJson(comp);
            } else {
                out(formatComponentHuman(comp));
            }
            return 0;
        }

        case 'tokens': {
            const category = typeof flags.category === 'string' ? flags.category : undefined;
            const payload = getTokensContract(store, category);
            if (asJson) {
                writeJson(payload);
            } else {
                const lines = [
                    `@itharbors/ui Design Tokens (${payload.totalTokens})`,
                    `Cascade: ${payload.cascadeOrder}`,
                    `SSR CSS: import '${payload.staticCssImport}'; | Runtime: ${payload.runtimeThemeApi}`,
                    '',
                    ...payload.tokens.map((t) => `  ${t.name.padEnd(32)} Light: ${t.light.padEnd(26)} Dark: ${t.dark}`),
                    '',
                ];
                out(lines.join('\n'));
            }
            return 0;
        }

        case 'themes': {
            const payload = getThemesContract(store);
            if (asJson) {
                writeJson(payload);
            } else {
                const lines = [
                    `${payload.package} — Pluggable Pure-CSS @layer Skins`,
                    `Cascade: ${payload.cascadeOrder}`,
                    `Single-Skin Default: ${payload.usageModes.singleSkinDefault}`,
                    `Multi-Skin Switcher: ${payload.usageModes.dynamicMultiSkin}`,
                    '',
                    ...payload.themes.map(
                        (t) =>
                            `  - ${t.id.padEnd(10)} (${t.gzipKB} KB gzip) [${t.layer}]: ${t.summary}`,
                    ),
                    '',
                ];
                out(lines.join('\n'));
            }
            return 0;
        }

        case 'blueprint':
        case 'blueprints': {
            const bpId = (args[0] || '').trim();
            if (!bpId) {
                if (flags.layout !== undefined) return writeError('Missing blueprint ID for --layout.');
                if (flags.density !== undefined) return writeError('Missing blueprint ID for --density.');
                const list = listBlueprints(store);
                const payload = { totalBlueprints: list.length, blueprints: list };
                if (asJson) {
                    writeJson(payload);
                } else {
                    const lines = [
                        `@itharbors/ui Domain Blueprints (${list.length})`,
                        '',
                        ...list.map(
                            (b) =>
                                `  - ${b.id} (${b.titleZh}) [skin: ${b.recommendedSkin}, ~${b.estimatedGzipKB} KB]\n    Elements: ${b.elements.map((e) => `<${e}>`).join(', ')}\n    ${b.summary}`,
                        ),
                        '',
                    ];
                    out(lines.join('\n'));
                }
                return 0;
            }

            const bp = getBlueprint(store, bpId);
            if (!bp) {
                return writeError(`Unknown blueprint "${bpId}".`, {
                    availableBlueprints: store.blueprints.map((b) => b.id),
                });
            }
            if (args.length > 1 || flags.layout !== undefined) {
                try {
                    const assembly = assembleBlueprints(store.blueprints, [bp.id, ...args.slice(1)], flags.layout, flags.density);
                    if (asJson) writeJson(assembly);
                    else out(assembly.code + '\n');
                    return 0;
                } catch (error) {
                    return writeError((error as Error).message);
                }
            }
            const configured = { ...bp };
            const densityError = applyDensity(configured, flags.density);
            if (densityError) return writeError(densityError);
            if (asJson) {
                writeJson(configured);
            } else {
                const lines = [
                    `${bp.id} — ${bp.title} (${bp.titleZh})`,
                    `Recommended Skin: ${bp.recommendedSkin} | Estimated Net Gzip: ~${bp.estimatedGzipKB} KB`,
                    `Packages: ${bp.packages.join(', ')}`,
                    `Elements: ${bp.elements.map((e) => `<${e}>`).join(', ')}`,
                    `Summary:  ${bp.summary}`,
                    '',
                    'Guardrails:',
                    ...bp.guardrails.map((g) => `  * ${g}`),
                    '',
                    '--- Standalone HTML + ESM Code ---',
                    configured.code,
                    '',
                ];
                out(lines.join('\n'));
            }
            return 0;
        }

        case 'build':
        case 'compose': {
            const intent = args.join(' ').trim();
            if (!intent) {
                return writeError('Missing intent description. Usage: itharbors-ui build "<intent>" [--json]');
            }
            const skinOpt = typeof flags.skin === 'string' ? flags.skin : undefined;
            if (skinOpt && !isValidSkinId(skinOpt)) {
                return writeError(`Invalid --skin "${skinOpt}". Expected one of: ide, modern, cyber, wireframe.`);
            }
            const kit = composeKit(store, intent, { skin: skinOpt });
            const densityError = applyDensity(kit, flags.density);
            if (densityError) return writeError(densityError);
            if (asJson) {
                writeJson(kit);
            } else {
                out(formatCompositionKitHuman(kit, flags.density));
            }
            return 0;
        }

        case 'init': {
            const skinOpt = typeof flags.skin === 'string' ? flags.skin : 'ide';
            if (!isValidSkinId(skinOpt)) {
                return writeError(`Invalid --skin "${skinOpt}". Expected one of: ide, modern, cyber, wireframe.`);
            }
            const filesOpt =
                typeof flags.files === 'string'
                    ? flags.files.split(',').map((s) => s.trim()).filter(Boolean)
                    : ['AGENTS.md'];

            try {
                const res = initAgentsFiles(store, {
                    dir: dirOpt,
                    files: filesOpt,
                    skin: skinOpt,
                });
                if (asJson) {
                    writeJson(res);
                } else {
                    for (const f of res.files) {
                        out(`[init] ${f.action.toUpperCase()} ${f.file} (skin: ${f.skin})\n`);
                    }
                }
                return 0;
            } catch (err: any) {
                return writeError(err?.message || String(err));
            }
        }

        default:
            return writeError(`Unknown command "${cmd}". Run "itharbors-ui --help" for available commands.`);
    }
}
