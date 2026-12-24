'use strict';

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type {
    BlueprintContract,
    ComponentAttributeContract,
    ComponentContract,
    ComponentEventContract,
    ComponentMemberContract,
    ContractStore,
    DesignTokenContract,
    SkinId,
    ThemePresetContract,
} from './types';

const BUNDLED_DATA_DIR = path.resolve(__dirname, '../data');
const CLI_PKG_PATH = path.resolve(__dirname, '../package.json');

const UI_PACKAGES = [
    '@itharbors/ui-core',
    '@itharbors/ui-primitives',
    '@itharbors/ui-themes',
    '@itharbors/ui-tree',
    '@itharbors/ui-graph',
];

function readJsonSafe(filePath: string): any | null {
    try {
        if (!fs.existsSync(filePath)) return null;
        return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
        return null;
    }
}

function buildComponentGuardrails(tagName: string, focusModel: string, events: ComponentEventContract[]): string[] {
    const notes: string[] = [
        'Style via --ui-* CSS variables, ::part(), <slot>, or $el.registerStyle(css) — never write descendant selectors trying to pierce Shadow DOM.',
    ];

    if (focusModel === 'Delegated-Focus') {
        notes.push(
            `<${tagName}> uses Delegated-Focus: never set a manual tabindex on the host element so hardware Tab stops only once.`,
        );
    }

    if (tagName === 'v-graph') {
        notes.push(
            'All 14 public <v-graph> events enforce bubbles: false — attach listeners directly on the <v-graph> host element ($graph.addEventListener(...)).',
        );
        notes.push(
            'node-connected is a controlled intent event: validate and call $graph.addLine(e.detail.line) to commit the wire.',
        );
    } else if (tagName === 'v-tree') {
        notes.push(
            'Pass tree data via $tree.setTreeData(items) — never JSON.stringify arrays into HTML attributes.',
        );
        notes.push(
            'item-drop is a controlled intent event: reorder your tree array and call $tree.setTreeData(nextTree).',
        );
    } else if (tagName === 'v-select') {
        notes.push(
            'Provide options either via declarative <option value="..."> children or JS $select.setOptions([...]) / $select.options = [...].',
        );
    } else if (tagName === 'v-number') {
        notes.push(
            'Project an axis label into <span slot="prefix">X</span> with the scrub attribute to enable horizontal drag-scrubbing; read numeric e.detail.value (number | null).',
        );
    } else if (tagName === 'v-popup') {
        notes.push(
            'Uses Top-Layer popover="manual" on [part="popup"] to escape ancestor overflow:hidden and z-index stacking contexts.',
        );
    } else if (events.some((ev) => !ev.isNativeEvent)) {
        notes.push(
            'Read interaction payloads from CustomEvent e.detail; programmatic JS property writes update view state silently without misfiring user change events.',
        );
    }

    return notes;
}

function normalizeDeclarationToContract(decl: any, fallback?: ComponentContract): ComponentContract {
    const tagName: string = decl.tagName;
    const shortId = tagName.replace(/^v-/, '');
    const meta = decl.metadata || {};

    const pkg: string =
        meta.package ||
        fallback?.package ||
        (tagName.startsWith('v-tree')
            ? '@itharbors/ui-tree'
            : tagName.startsWith('v-graph')
              ? '@itharbors/ui-graph'
              : '@itharbors/ui-primitives');

    const imports = meta.imports ||
        fallback?.imports || {
            subpath: pkg === '@itharbors/ui-primitives' ? `@itharbors/ui-primitives/${shortId}` : pkg,
            pure:
                pkg === '@itharbors/ui-primitives'
                    ? `import { ${decl.name} } from '@itharbors/ui-primitives/pure'`
                    : null,
            package: pkg,
        };

    const bundleSize = meta.bundleSize ||
        fallback?.bundleSize || {
            ownMinKB: '0.00',
            ownGzipKB: '0.00',
            standaloneGzipKB: null,
            budgetGzipKB: '0.00',
        };

    const attributes: ComponentAttributeContract[] = (decl.attributes || []).map((a: any) => ({
        name: a.name,
        type: a.type?.text || 'string',
        ...(a.default !== undefined ? { default: a.default } : {}),
        ...(a.description ? { description: a.description } : {}),
    }));

    const properties: ComponentMemberContract[] = [];
    const methods: ComponentMemberContract[] = [];

    for (const m of decl.members || []) {
        if (m.kind === 'field') {
            properties.push({
                kind: 'field',
                name: m.name,
                type: m.type?.text || 'any',
                ...(m.readonly ? { readonly: true } : {}),
                ...(m.attribute ? { attribute: m.attribute } : {}),
                ...(m.reflects ? { reflects: true } : {}),
                ...(m.description ? { description: m.description } : {}),
            });
        } else if (m.kind === 'method') {
            const params = (m.parameters || [])
                .map((p: any) => `${p.rest ? '...' : ''}${p.name}${p.optional ? '?' : ''}: ${p.type?.text || 'any'}`)
                .join(', ');
            const ret = m.return?.type?.text || 'void';
            methods.push({
                kind: 'method',
                name: m.name,
                signature: `${m.name}(${params}): ${ret}`,
                returnType: ret,
                ...(m.inheritedFrom?.name ? { inheritedFrom: m.inheritedFrom.name } : {}),
                ...(m.description ? { description: m.description } : {}),
            });
        }
    }

    const exportparts: string[] = meta.exportparts || fallback?.exportparts || [];
    const exportSet = new Set(exportparts);

    const parts = (decl.cssParts || []).map((p: any) => ({
        name: p.name,
        exported: exportSet.has(p.name),
        description: p.description || `Exposed Shadow DOM "${p.name}" part`,
    }));

    const slots = (decl.slots || []).map((s: any) => ({
        name: s.name || '',
        displayName: s.name ? s.name : '(default)',
        description: s.description || (s.name ? `Named "${s.name}" slot` : 'Default content slot'),
    }));

    const rawEventContracts: any[] = meta.eventContracts || decl.events || [];
    const events: ComponentEventContract[] = rawEventContracts.map((ev: any) => ({
        name: ev.name,
        detailType: ev.detailType || ev.type?.text || 'any',
        detailShape: ev.detailShape || ev.type?.text || '{}',
        bubbles: typeof ev.bubbles === 'boolean' ? ev.bubbles : tagName !== 'v-graph',
        cancelable: typeof ev.cancelable === 'boolean' ? ev.cancelable : tagName !== 'v-graph',
        isNativeEvent: Boolean(ev.isNativeEvent),
        description: ev.description || `Dispatched "${ev.name}" event`,
    }));

    const focusModel: string = meta.focusModel || fallback?.focusModel || 'Non-Focusable';
    const category: string = meta.category || fallback?.category || 'General';
    const observedAttributes: string[] =
        meta.observedAttributes || fallback?.observedAttributes || attributes.map((a) => a.name);
    const reflectedStates: string[] = meta.reflectedStates || fallback?.reflectedStates || [];

    return {
        id: shortId,
        tagName,
        className: decl.name,
        package: pkg,
        category,
        focusModel,
        summary: decl.summary || decl.description || fallback?.summary || '',
        imports,
        bundleSize,
        observedAttributes,
        attributes,
        properties,
        methods,
        parts,
        exportparts,
        slots,
        reflectedStates,
        events,
        guardrails: buildComponentGuardrails(tagName, focusModel, events),
    };
}

function buildThemesCatalog(): ThemePresetContract[] {
    return [
        {
            id: 'wireframe',
            name: 'Wireframe Baseline (Default)',
            layer: '@layer ui-base',
            cssImport: '@itharbors/ui-core/theme.css',
            switcherImport: '@itharbors/ui-themes/skins.css',
            runtimeCall: "setSkin('wireframe')",
            gzipKB: '0.43',
            summary:
                'Built-in zero-aggression skeleton wireframe baseline shipped in @itharbors/ui-core (@layer ui-base) with automatic Light/Dark token adaptation.',
            bestFor: ['White-label apps', 'Custom design systems', 'Architecture prototyping'],
        },
        {
            id: 'ide',
            name: 'IDE Workbench & Inspector Skin',
            layer: '@layer ui-themes.ide',
            cssImport: '@itharbors/ui-themes/ide.css',
            switcherImport: '@itharbors/ui-themes/skins.css',
            runtimeCall: "setSkin('ide')",
            gzipKB: '1.27',
            summary:
                'High-density 22px compact editor & inspector skin with 3px precision radius, tabular-nums numeric alignment, and crisp VS Code / Linear style focus rings.',
            bestFor: ['Web IDEs', 'Node editors', 'Property inspectors', 'DevTools & Studios'],
        },
        {
            id: 'modern',
            name: 'Modern SaaS Skin',
            layer: '@layer ui-themes.modern',
            cssImport: '@itharbors/ui-themes/modern.css',
            switcherImport: '@itharbors/ui-themes/skins.css',
            runtimeCall: "setSkin('modern')",
            gzipKB: '1.06',
            summary:
                'Clean indigo-accented SaaS aesthetic featuring pill-rounded buttons (999px), soft focus halos, and balanced spacing.',
            bestFor: ['SaaS dashboards', 'Command palettes', 'Workflow builders', 'Admin tools'],
        },
        {
            id: 'cyber',
            name: 'Cyber Terminal Skin',
            layer: '@layer ui-themes.cyber',
            cssImport: '@itharbors/ui-themes/cyber.css',
            switcherImport: '@itharbors/ui-themes/skins.css',
            runtimeCall: "setSkin('cyber')",
            gzipKB: '0.93',
            summary:
                'Sharp 0px zero-radius terminal aesthetic with JetBrains Mono typography, uppercase action labels, and emerald-neon contrast.',
            bestFor: ['Telemetry consoles', 'Terminal tools', 'Game/shader debuggers'],
        },
    ];
}

export function isValidSkinId(skin: string | undefined | null): skin is SkinId {
    return skin === 'wireframe' || skin === 'modern' || skin === 'cyber' || skin === 'ide';
}

function getSystemTmpRoots(): Set<string> {
    const roots = new Set<string>();
    const rawTmp = path.resolve(os.tmpdir());
    roots.add(rawTmp);
    try {
        roots.add(fs.realpathSync(rawTmp));
    } catch {
        // Ignore if realpath fails
    }
    return roots;
}

function isUiRepoRoot(dir: string): boolean {
    const pkg = readJsonSafe(path.join(dir, 'package.json'));
    return Boolean(
        pkg &&
            pkg.name === '@itharbors/ui' &&
            fs.existsSync(path.join(dir, 'custom-elements.json')) &&
            fs.existsSync(path.join(dir, 'blueprints.json')) &&
            fs.existsSync(path.join(dir, 'llms.txt')),
    );
}

function hasInstalledUiPackages(dir: string): boolean {
    return UI_PACKAGES.some((pkgName) => {
        const pkgDir = path.join(dir, 'node_modules', ...pkgName.split('/'));
        return (
            fs.existsSync(path.join(pkgDir, 'package.json')) ||
            fs.existsSync(path.join(pkgDir, 'custom-elements.json'))
        );
    });
}

/**
 * Walks upward from startDir to locate either:
 *   1. The @itharbors/ui monorepo root itself ('workspace'), or
 *   2. The nearest ancestor directory containing hoisted/local node_modules/@itharbors/ui-* ('node_modules').
 * Stops at the first hit, at the OS temp directory root (preserving temp-dir test isolation), or at filesystem root.
 */
function resolveAncestorContractRoot(
    startDir: string,
): { kind: 'workspace' | 'node_modules'; dir: string } | null {
    const tmpRoots = getSystemTmpRoots();
    let cur = path.resolve(startDir);

    while (true) {
        if (tmpRoots.has(cur)) {
            break;
        }
        if (isUiRepoRoot(cur)) {
            return { kind: 'workspace', dir: cur };
        }
        if (hasInstalledUiPackages(cur)) {
            return { kind: 'node_modules', dir: cur };
        }
        const parent = path.dirname(cur);
        if (parent === cur) {
            break;
        }
        cur = parent;
    }
    return null;
}

export function loadContractStore(options: { cwd?: string } = {}): ContractStore {
    const cwd = path.resolve(options.cwd || process.cwd());
    const cliPkg = readJsonSafe(CLI_PKG_PATH) || { version: '0.1.0' };

    const bundledCemPath = path.join(BUNDLED_DATA_DIR, 'custom-elements.json');
    const bundledBpPath = path.join(BUNDLED_DATA_DIR, 'blueprints.json');
    const bundledLlmsPath = path.join(BUNDLED_DATA_DIR, 'llms.txt');

    if (!fs.existsSync(bundledCemPath) || !fs.existsSync(bundledBpPath) || !fs.existsSync(bundledLlmsPath)) {
        throw new Error(
            `Missing bundled contract snapshots in ${BUNDLED_DATA_DIR}. Run "npm run build" or "npm run cem" first.`,
        );
    }

    let rawCemJson = fs.readFileSync(bundledCemPath, 'utf8');
    let rawBlueprintsJson = fs.readFileSync(bundledBpPath, 'utf8');
    let rawLlmsTxt = fs.readFileSync(bundledLlmsPath, 'utf8');
    let contractSource: ContractStore['contractSource'] = 'bundled-snapshot';

    const ancestorHit = resolveAncestorContractRoot(cwd);

    if (ancestorHit && ancestorHit.kind === 'workspace') {
        rawCemJson = fs.readFileSync(path.join(ancestorHit.dir, 'custom-elements.json'), 'utf8');
        rawBlueprintsJson = fs.readFileSync(path.join(ancestorHit.dir, 'blueprints.json'), 'utf8');
        rawLlmsTxt = fs.readFileSync(path.join(ancestorHit.dir, 'llms.txt'), 'utf8');
        contractSource = 'local-workspace';
    }

    const rootCem = JSON.parse(rawCemJson);
    const blueprintsDoc = JSON.parse(rawBlueprintsJson);

    const elementsByTag = new Map<string, ComponentContract>();
    for (const mod of rootCem.modules || []) {
        for (const decl of mod.declarations || []) {
            if (decl && decl.customElement && decl.tagName) {
                const contract = normalizeDeclarationToContract(decl);
                elementsByTag.set(contract.tagName, contract);
            }
        }
    }

    // Version-alignment awareness: inspect nearest resolved node_modules/@itharbors/ui-* (supports hoisted monorepos)
    const detectedVersions: Record<string, string> = {};
    let overlaidLocalCem = false;
    const nodeModulesBaseDir = ancestorHit ? ancestorHit.dir : null;

    if (nodeModulesBaseDir) {
        for (const pkgName of UI_PACKAGES) {
            const pkgDir = path.join(nodeModulesBaseDir, 'node_modules', ...pkgName.split('/'));
            const localPkgJson = readJsonSafe(path.join(pkgDir, 'package.json'));
            if (localPkgJson && typeof localPkgJson.version === 'string') {
                detectedVersions[pkgName] = localPkgJson.version;
            }
            if (contractSource !== 'local-workspace') {
                const localCem = readJsonSafe(path.join(pkgDir, 'custom-elements.json'));
                if (localCem && Array.isArray(localCem.modules)) {
                    for (const mod of localCem.modules) {
                        for (const decl of mod.declarations || []) {
                            if (decl && decl.customElement && decl.tagName) {
                                const prev = elementsByTag.get(decl.tagName);
                                elementsByTag.set(decl.tagName, normalizeDeclarationToContract(decl, prev));
                                overlaidLocalCem = true;
                            }
                        }
                    }
                }
            }
        }
    }

    if (overlaidLocalCem && contractSource !== 'local-workspace') {
        contractSource = 'local-node_modules';
    }

    const elements = Array.from(elementsByTag.values());
    const tokens: DesignTokenContract[] = Array.isArray(rootCem.designTokens) ? rootCem.designTokens : [];
    const themes = buildThemesCatalog();
    const blueprints: BlueprintContract[] = Array.isArray(blueprintsDoc.blueprints) ? blueprintsDoc.blueprints : [];
    const blueprintsById = new Map<string, BlueprintContract>();
    for (const bp of blueprints) {
        blueprintsById.set(bp.id, bp);
    }

    return {
        cliVersion: String(cliPkg.version || '0.1.0'),
        schemaVersion: String(rootCem.schemaVersion || '2.1.0'),
        contractSource,
        cwd,
        detectedVersions,
        packageSizes: rootCem.packageSizes || {},
        elements,
        elementsByTag,
        tokens,
        themes,
        blueprints,
        blueprintsById,
        rawCemJson,
        rawBlueprintsJson,
        rawLlmsTxt,
    };
}

export function normalizeTagInput(tagOrName: string): string {
    const cleaned = String(tagOrName || '')
        .trim()
        .replace(/^<|>$/g, '')
        .trim();
    if (!cleaned) return '';
    const lower = cleaned.toLowerCase();
    if (lower.startsWith('v-')) return lower;
    if (lower.endsWith('element')) {
        // e.g. GraphNodeParamElement -> v-graph-node-param
        const kebab = cleaned
            .replace(/Element$/i, '')
            .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
            .toLowerCase();
        return `v-${kebab}`;
    }
    return `v-${lower}`;
}

export function getComponentContract(store: ContractStore, tagOrName: string): ComponentContract | null {
    const normalized = normalizeTagInput(tagOrName);
    if (store.elementsByTag.has(normalized)) {
        return store.elementsByTag.get(normalized)!;
    }
    return null;
}

export function suggestClosestComponents(store: ContractStore, query: string): string[] {
    const q = String(query || '').toLowerCase().replace(/^v-/, '');
    if (!q) return store.elements.map((e) => e.tagName);
    return store.elements
        .map((e) => {
            let score = 0;
            if (e.id.includes(q) || q.includes(e.id)) score += 5;
            if (e.category.toLowerCase().includes(q)) score += 2;
            for (const ch of q) {
                if (e.id.includes(ch)) score += 0.25;
            }
            return { tag: e.tagName, score };
        })
        .filter((x) => x.score > 0.5)
        .sort((a, b) => b.score - a.score)
        .slice(0, 5)
        .map((x) => x.tag);
}

export function getTokensContract(store: ContractStore, category?: string) {
    const catFilter = category ? category.trim().toLowerCase() : '';
    const filtered = catFilter
        ? store.tokens.filter((t) => t.category.toLowerCase() === catFilter || t.name.includes(catFilter))
        : store.tokens;

    return {
        totalTokens: filtered.length,
        cascadeOrder: '@layer ui-base, ui-themes; /* ui-base < ui-themes < unlayered consumer CSS */',
        staticCssImport: "@itharbors/ui-core/theme.css",
        runtimeThemeApi: "import { setTheme } from '@itharbors/ui-core'; setTheme('light' | 'dark');",
        htmlAttribute: 'data-ui-theme="light" | "dark"',
        tokens: filtered,
    };
}

export function getThemesContract(store: ContractStore) {
    return {
        package: '@itharbors/ui-themes',
        cascadeOrder: '@layer ui-base, ui-themes; /* ui-base < ui-themes < unlayered consumer CSS */',
        usageModes: {
            singleSkinDefault: "import '@itharbors/ui-core/theme.css'; import '@itharbors/ui-themes/ide.css';",
            dynamicMultiSkin:
                "import '@itharbors/ui-themes/skins.css'; import { setSkin } from '@itharbors/ui-themes'; setSkin('ide');",
        },
        htmlAttribute: 'data-ui-skin="wireframe" | "modern" | "cyber" | "ide"',
        themes: store.themes,
    };
}

export function listBlueprints(store: ContractStore) {
    return store.blueprints.map((bp) => ({
        id: bp.id,
        title: bp.title,
        titleZh: bp.titleZh,
        category: bp.category,
        densities: bp.densities,
        recommendedSkin: bp.recommendedSkin,
        estimatedGzipKB: bp.estimatedGzipKB,
        summary: bp.summary,
        summaryZh: bp.summaryZh,
        packages: bp.packages,
        elements: bp.elements,
        keywords: bp.keywords,
    }));
}

export function getBlueprint(store: ContractStore, id: string): BlueprintContract | null {
    const key = String(id || '').trim().toLowerCase();
    return store.blueprintsById.get(key) || null;
}
