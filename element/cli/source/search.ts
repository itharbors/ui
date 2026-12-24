'use strict';

import { isValidSkinId } from './store';
import type {
    BlueprintContract,
    ComponentContract,
    ComposedElementRole,
    CompositionKit,
    ContractStore,
    SearchHit,
    SearchHitKind,
    SearchResult,
    SkinId,
} from './types';

/**
 * Bilingual Domain Synonym Groups for Web Components, IDE Workbenches, Visual Node Graphs & Design Tokens.
 */
const SYNONYM_GROUPS: string[][] = [
    ['ide', 'workbench', 'studio', 'editor', 'shell', 'three-column', '3-column', '工作台', '编辑器', '三栏', '开发环境'],
    ['inspector', 'property', 'properties', 'parameter', 'settings', '检查器', '属性检查器', '属性面板', '属性栏', '调参'],
    ['tree', 'v-tree', 'outline', 'hierarchy', 'explorer', 'folder', 'virtual-scroll', '树', '大纲', '大纲树', '资源树', '目录树', '层级', '虚拟滚动'],
    ['graph', 'v-graph', 'node', 'canvas', 'topology', 'wire', 'edge', 'port', '图', '节点图', '节点画布', '画布', '连线', '拓扑', '端口'],
    ['flowchart', 'flow-chart', 'workflow', 'pipeline', 'diagram', '流程图', '工作流', '管线图'],
    ['class-diagram', 'uml', 'schema', 'modeler', 'architecture', '类图', '建模', '架构图'],
    ['json', 'serialize', 'serialization', 'export', 'import', 'exportgraph', 'importgraph', '序列化', '导入导出', '保存加载'],
    ['sync', 'bidirectional', 'linkage', 'dnd', 'drag-and-drop', 'item-drop', 'node-connected', '联动', '双向联动', '双向同步', '拖拽', '拖拽重排'],
    ['popup', 'v-popup', 'popover', 'top-layer', 'floating', 'overlay', 'dropdown', 'tooltip', 'escape', '悬浮', '浮层', '气泡', '弹窗', '突破裁切'],
    ['command', 'palette', 'toolbar', 'quick-actions', 'shortcut', 'cmd-k', 'menu', '命令面板', '快捷命令', '快捷工具栏', '菜单'],
    ['button', 'v-button', 'action', 'trigger', 'submit', 'cta', 'click', 'loading', '按钮', '动作', '触发器', '提交'],
    ['input', 'v-input', 'search', 'textfield', 'text-input', 'clearable', 'invalid', 'validation', '输入框', '搜索框', '检索', '校验'],
    ['number', 'v-number', 'numeric', 'scrub', 'stepper', 'spinbutton', 'coordinates', 'transform', '数值', '数字输入', '拖拽微调', '横向拖拽', '坐标', '尺寸'],
    ['select', 'v-select', 'combobox', 'listbox', 'option', 'picker', '下拉', '下拉框', '选择器', '单选'],
    ['checkbox', 'v-checkbox', 'check', 'indeterminate', 'tri-state', 'multi-select', '复选框', '勾选', '多选', '半选'],
    ['switch', 'v-switch', 'toggle', 'boolean', '开关', '切换开关'],
    ['panel', 'v-panel', 'card', 'container', 'box', 'pane', 'sidebar', '面板', '卡片', '容器', '侧边栏'],
    ['divider', 'v-divider', 'separator', 'hr', 'split-line', 'dashed', '分割线', '分隔符'],
    ['text', 'v-text', 'typography', 'label', 'badge', 'code', 'truncate', '文本', '排版', '标签', '代码文字'],
    ['theme', 'skin', 'dark', 'light', 'modern', 'cyber', 'wireframe', 'setskin', 'settheme', '主题', '皮肤', '换肤', '明暗', '暗黑', '现代', '赛博', '线框'],
    ['token', 'css-variable', 'color', 'radius', 'border', 'surface', 'primary', '令牌', '设计令牌', '变量', '颜色', '圆角', '边框'],
];

const SYNONYM_MAP = new Map<string, Set<string>>();
const CHINESE_PHRASES: string[] = [];

for (const group of SYNONYM_GROUPS) {
    const normalizedGroup = group.map((t) => t.toLowerCase());
    for (const term of normalizedGroup) {
        if (!SYNONYM_MAP.has(term)) {
            SYNONYM_MAP.set(term, new Set());
        }
        const bucket = SYNONYM_MAP.get(term)!;
        for (const peer of normalizedGroup) {
            if (peer !== term) bucket.add(peer);
        }
        if (/[\u4e00-\u9fff]/.test(term)) {
            CHINESE_PHRASES.push(term);
        }
    }
}

// Sort Chinese vocabulary longest-first for greedy phrase matching on unspaced sentences
CHINESE_PHRASES.sort((a, b) => b.length - a.length);

export interface TokenizedQuery {
    text: string;
    direct: string[];
    expanded: string[];
}

export function tokenizeQuery(rawQuery: string): TokenizedQuery {
    const text = String(rawQuery || '').trim().toLowerCase();
    if (!text) return { text, direct: [], expanded: [] };

    const directSet = new Set<string>();

    // 1. Extract ASCII words, CSS tokens (--ui-*), custom tags (v-*), and hyphenated terms
    const asciiMatches = text.match(/--ui-[a-z0-9-]+|v-[a-z0-9-]+|[a-z0-9]+(?:-[a-z0-9]+)*/g) || [];
    const stopWords = new Set(['with', 'and', 'for', 'the', 'from', 'into', 'that', 'this', 'using', 'based']);
    for (const token of asciiMatches) {
        if (stopWords.has(token)) continue;
        directSet.add(token);
        if (token.includes('-') && !token.startsWith('--ui-')) {
            for (const sub of token.split('-')) {
                if (sub.length >= 2 && sub !== 'v' && !stopWords.has(sub)) {
                    directSet.add(sub);
                }
            }
        }
    }

    // 2. Extract known Chinese domain phrases + 2-char CJK bigrams from CJK runs
    const cjkRuns = text.match(/[\u4e00-\u9fff]+/g) || [];
    const cjkStopChars = /[的与和及带或中在为可]/g;
    for (const run of cjkRuns) {
        for (const phrase of CHINESE_PHRASES) {
            if (run.includes(phrase)) {
                directSet.add(phrase);
            }
        }
        const cleaned = run.replace(cjkStopChars, ' ').trim();
        for (const seg of cleaned.split(/\s+/).filter(Boolean)) {
            if (seg.length <= 4) {
                directSet.add(seg);
            }
            for (let i = 0; i <= seg.length - 2; i++) {
                const bigram = seg.slice(i, i + 2);
                if (SYNONYM_MAP.has(bigram) || seg.length <= 3) {
                    directSet.add(bigram);
                }
            }
        }
    }

    const direct = Array.from(directSet);
    const expandedSet = new Set<string>();

    for (const term of direct) {
        const syns = SYNONYM_MAP.get(term);
        if (syns) {
            for (const s of syns) {
                if (!directSet.has(s)) {
                    expandedSet.add(s);
                }
            }
        }
    }

    return {
        text,
        direct,
        expanded: Array.from(expandedSet),
    };
}

function scoreCorpusFields(
    fields: Array<{ text: string; weight: number }>,
    tokenized: TokenizedQuery,
): { score: number; matchedTerms: string[] } {
    let score = 0;
    const matched = new Set<string>();

    const lowerFields = fields.map((f) => ({
        text: String(f.text || '').toLowerCase(),
        weight: f.weight,
    }));

    for (const term of tokenized.direct) {
        let termScore = 0;
        for (const f of lowerFields) {
            if (!f.text) continue;
            if (f.text === term) {
                termScore = Math.max(termScore, f.weight * 2.0);
            } else if (f.text.includes(term)) {
                termScore = Math.max(termScore, f.weight);
            }
        }
        if (termScore > 0) {
            score += termScore;
            matched.add(term);
        }
    }

    for (const syn of tokenized.expanded) {
        let synScore = 0;
        for (const f of lowerFields) {
            if (!f.text) continue;
            if (f.text === syn) {
                synScore = Math.max(synScore, f.weight * 0.85);
            } else if (f.text.includes(syn)) {
                synScore = Math.max(synScore, f.weight * 0.55);
            }
        }
        if (synScore > 0) {
            score += synScore;
            matched.add(syn);
        }
    }

    return {
        score: Number(score.toFixed(2)),
        matchedTerms: Array.from(matched).slice(0, 8),
    };
}

function scoreComponent(el: ComponentContract, tokenized: TokenizedQuery) {
    return scoreCorpusFields(
        [
            { text: el.tagName, weight: 10 },
            { text: el.id, weight: 9 },
            { text: el.className, weight: 7 },
            { text: el.category, weight: 5 },
            { text: el.focusModel, weight: 4 },
            { text: el.summary, weight: 5 },
            { text: el.attributes.map((a) => `${a.name} ${a.description || ''}`).join(' '), weight: 4 },
            { text: el.methods.map((m) => m.name).join(' '), weight: 4 },
            { text: el.events.map((e) => `${e.name} ${e.description}`).join(' '), weight: 4 },
            { text: el.parts.map((p) => p.name).join(' '), weight: 3 },
        ],
        tokenized,
    );
}

function scoreBlueprint(bp: BlueprintContract, tokenized: TokenizedQuery) {
    // Prevent many related terms from outweighing a direct match on the requested control.
    const fields = [
        { text: bp.id, weight: 11 },
        { text: bp.title, weight: 9 },
        { text: bp.titleZh, weight: 9 },
        { text: bp.keywords.join(' '), weight: 8 },
        { text: [...(bp.synonyms?.en || []), ...(bp.synonyms?.zh || [])].join(' '), weight: 8 },
        { text: bp.summary, weight: 6 },
        { text: bp.summaryZh, weight: 6 },
        { text: bp.elements.join(' '), weight: 5 },
    ];
    const result = scoreCorpusFields(fields, tokenized);
    const names = [bp.id, bp.title, bp.titleZh, ...bp.keywords, ...bp.synonyms.en, ...bp.synonyms.zh];
    if (names.some(name => name.toLowerCase() === tokenized.text)) {
        // Exact names outrank the maximum contribution of all expanded synonyms.
        result.score += 11 * (1 + tokenized.expanded.length);
    }
    return result;
}

const KIND_PRIORITY: Record<SearchHitKind, number> = {
    blueprint: 0,
    component: 1,
    theme: 2,
    token: 3,
};

export function searchAll(
    store: ContractStore,
    query: string,
    options: { limit?: number } = {},
): SearchResult {
    const tokenized = tokenizeQuery(query);
    const hits: SearchHit[] = [];

    for (const el of store.elements) {
        const { score, matchedTerms } = scoreComponent(el, tokenized);
        if (score > 0) {
            hits.push({
                kind: 'component',
                id: el.tagName,
                title: `<${el.tagName}> (${el.className})`,
                score,
                summary: el.summary,
                matchedTerms,
                package: el.package,
                importPath: el.imports.subpath,
                gzipKB: el.bundleSize.ownGzipKB,
            });
        }
    }

    for (const bp of store.blueprints) {
        const { score, matchedTerms } = scoreBlueprint(bp, tokenized);
        if (score > 0) {
            hits.push({
                kind: 'blueprint',
                id: bp.id,
                title: `${bp.title} (${bp.titleZh})`,
                score,
                summary: bp.summary,
                matchedTerms,
                package: bp.packages.join(', '),
                gzipKB: bp.estimatedGzipKB,
            });
        }
    }

    for (const tok of store.tokens) {
        const { score, matchedTerms } = scoreCorpusFields(
            [
                { text: tok.name, weight: 10 },
                { text: tok.category, weight: 5 },
                { text: `${tok.light} ${tok.dark}`, weight: 3 },
            ],
            tokenized,
        );
        if (score > 0) {
            hits.push({
                kind: 'token',
                id: tok.name,
                title: `${tok.name} (${tok.category})`,
                score,
                summary: `Light: ${tok.light} | Dark: ${tok.dark}`,
                matchedTerms,
                package: '@itharbors/ui-core',
            });
        }
    }

    for (const th of store.themes) {
        const { score, matchedTerms } = scoreCorpusFields(
            [
                { text: th.id, weight: 10 },
                { text: th.name, weight: 8 },
                { text: th.summary, weight: 5 },
                { text: th.bestFor.join(' '), weight: 5 },
            ],
            tokenized,
        );
        if (score > 0) {
            hits.push({
                kind: 'theme',
                id: th.id,
                title: th.name,
                score,
                summary: th.summary,
                matchedTerms,
                package: th.id === 'wireframe' ? '@itharbors/ui-core' : '@itharbors/ui-themes',
                importPath: th.cssImport || th.switcherImport,
                gzipKB: th.gzipKB,
            });
        }
    }

    hits.sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (KIND_PRIORITY[a.kind] !== KIND_PRIORITY[b.kind]) {
            return KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind];
        }
        return a.id.localeCompare(b.id);
    });

    const counts: Record<SearchHitKind, number> = {
        component: 0,
        blueprint: 0,
        token: 0,
        theme: 0,
    };
    for (const h of hits) {
        counts[h.kind] += 1;
    }

    const limit = options.limit && options.limit > 0 ? options.limit : 25;

    return {
        query,
        tokens: tokenized.direct,
        expandedTerms: tokenized.expanded,
        totalHits: hits.length,
        counts,
        results: hits.slice(0, limit),
    };
}

function resolveSkinForIntent(
    store: ContractStore,
    tokenized: TokenizedQuery,
    primaryBp: BlueprintContract,
    explicitSkin?: string,
): { id: SkinId; reason: string } {
    if (isValidSkinId(explicitSkin)) {
        return { id: explicitSkin, reason: `Explicitly requested --skin ${explicitSkin}` };
    }
    const directSet = new Set(tokenized.direct);
    if (directSet.has('cyber') || directSet.has('赛博')) {
        return { id: 'cyber', reason: 'Detected cyber / terminal aesthetic keywords in intent' };
    }
    if (directSet.has('modern') || directSet.has('现代')) {
        return { id: 'modern', reason: 'Detected modern SaaS aesthetic keywords in intent' };
    }
    if (directSet.has('wireframe') || directSet.has('线框')) {
        return { id: 'wireframe', reason: 'Detected bare wireframe baseline keywords in intent' };
    }
    if (directSet.has('ide') || directSet.has('workbench') || directSet.has('inspector') || directSet.has('工作台') || directSet.has('检查器')) {
        return { id: 'ide', reason: 'High-density 22px IDE skin recommended for editor, outline, and inspector layouts' };
    }
    return {
        id: primaryBp.recommendedSkin,
        reason: `Recommended default skin for blueprint "${primaryBp.id}"`,
    };
}

export function applyDensity(result: BlueprintContract | CompositionKit, density: unknown): string | undefined {
    if (density === undefined) return;
    if (!result.densities) return 'This blueprint does not support --density.';
    if (typeof density !== 'string' || !result.densities.includes(density)) {
        return `Invalid --density. Expected ${result.densities.join(', ')}.`;
    }
    const render = (code: string) => code.replace('data-ui-density="auto"', `data-ui-density="${density}"`);
    if ('starterCode' in result) result.starterCode = render(result.starterCode);
    else result.code = render(result.code);
}

export function composeKit(
    store: ContractStore,
    intent: string,
    options: { skin?: string } = {},
): CompositionKit {
    const tokenized = tokenizeQuery(intent);

    // 1. Score all blueprints against intent
    const scoredBlueprints = store.blueprints
        .map((bp) => {
            const { score } = scoreBlueprint(bp, tokenized);
            return { bp, score };
        })
        .sort((a, b) => b.score - a.score || a.bp.id.localeCompare(b.bp.id));

    const primaryEntry =
        scoredBlueprints[0] && scoredBlueprints[0].score > 0
            ? scoredBlueprints[0]
            : { bp: store.blueprints[0], score: 1 };
    const primaryBp = primaryEntry.bp;

    // 2. Determine recommended skin
    const skinChoice = resolveSkinForIntent(store, tokenized, primaryBp, options.skin);
    const themeMeta = store.themes.find((t) => t.id === skinChoice.id) || store.themes[1];

    // 3. Collect elements: start with primaryBlueprint.elements + any directly matched components
    const selectedTagSet = new Set<string>(primaryBp.elements);
    const directTermSet = new Set(tokenized.direct);
    const expandedTermSet = new Set(tokenized.expanded);

    for (const el of store.elements) {
        if (el.id === 'tree-item' || el.id === 'graph-node' || el.id === 'graph-node-param') continue;
        if (
            directTermSet.has(el.tagName) ||
            directTermSet.has(el.id) ||
            expandedTermSet.has(el.tagName)
        ) {
            selectedTagSet.add(el.tagName);
        }
    }

    const composedElements: ComposedElementRole[] = [];
    const packagesSet = new Set<string>(['@itharbors/ui-core']);
    const importsSet = new Set<string>(["import '@itharbors/ui-core/theme.css';"]);

    if (skinChoice.id !== 'wireframe') {
        packagesSet.add('@itharbors/ui-themes');
        importsSet.add(`import '@itharbors/ui-themes/${skinChoice.id}.css';`);
    }

    if (primaryBp.densities) {
        packagesSet.add('@itharbors/ui-themes');
        importsSet.add("import '@itharbors/ui-themes/layout.css';");
    }

    for (const tagName of Array.from(selectedTagSet)) {
        const el = store.elementsByTag.get(tagName);
        if (!el) continue;
        packagesSet.add(el.package);
        importsSet.add(`import '${el.imports.subpath}';`);

        const ownMethods = el.methods.filter((m) => !m.inheritedFrom).map((m) => m.signature || m.name);
        const rwProps = el.properties.filter((p) => !p.readonly).map((p) => `${p.name}: ${p.type}`);

        composedElements.push({
            tagName: el.tagName,
            className: el.className,
            package: el.package,
            import: `import '${el.imports.subpath}';`,
            focusModel: el.focusModel,
            ownGzipKB: el.bundleSize.ownGzipKB,
            role: primaryBp.elementRoles[tagName] || el.summary,
            keyAttributes: el.attributes.slice(0, 6).map((a) => a.name),
            keyMethodsOrProperties: [...rwProps, ...ownMethods].slice(0, 6),
            keyEvents: el.events.map((ev) => `${ev.name}${!ev.bubbles ? ' (bubbles: false)' : ''}`),
        });
    }

    // Preserve special graph preset imports if primary blueprint is schema-flow-builder
    for (const imp of primaryBp.imports) {
        if (imp.includes('flow-chart') || imp.includes('class-diagram')) {
            importsSet.add(imp);
        }
    }

    // 4. Assemble deduplicated, context-aware Web Components guardrails
    const guardrailsSet = new Set<string>([
        'NEVER pierce Shadow DOM with descendant selectors (e.g. "v-button div" or "v-input input"); customize exclusively via --ui-* CSS variables, ::part(), <slot>, or registerStyle().',
        'Pass scalar config/booleans via HTML Attributes and complex arrays/objects via JS DOM Properties or instance methods — never JSON.stringify structured data into attributes.',
        ...primaryBp.guardrails,
    ]);

    if (selectedTagSet.has('v-graph')) {
        guardrailsSet.add(
            '<v-graph> Host Isolation: All 14 public events have bubbles: false. Attach listeners directly on $graph.addEventListener(...) and commit wires inside node-connected via $graph.addLine(e.detail.line).',
        );
    }
    if (selectedTagSet.has('v-tree')) {
        guardrailsSet.add(
            '<v-tree> Controlled Data: Feed hierarchy via $tree.setTreeData(items); handle item-drop by reordering your data array and re-calling $tree.setTreeData(nextTree).',
        );
    }
    if (selectedTagSet.has('v-popup')) {
        guardrailsSet.add(
            '<v-popup> Top Layer: Uses popover="manual" on ::part(popup) to escape overflow:hidden containers; call $popup.reposition() when anchor geometry moves.',
        );
    }

    const packages = Array.from(packagesSet);

    return {
        intent,
        detectedKeywords: tokenized.direct,
        recommendedSkin: {
            id: skinChoice.id,
            name: themeMeta.name,
            cssImport: themeMeta.cssImport || '@itharbors/ui-core/theme.css',
            switcherCall: themeMeta.runtimeCall,
            reason: skinChoice.reason,
        },
        primaryBlueprint: {
            id: primaryBp.id,
            title: primaryBp.title,
            titleZh: primaryBp.titleZh,
            score: primaryEntry.score,
            summary: primaryBp.summary,
            estimatedGzipKB: primaryBp.estimatedGzipKB,
        },
        alternativeBlueprints: scoredBlueprints
            .filter((x) => x.bp.id !== primaryBp.id && x.score > 0)
            .slice(0, 3)
            .map((x) => ({
                id: x.bp.id,
                title: x.bp.title,
                score: x.score,
            })),
        packages,
        installCommand: `npm install ${packages.join(' ')}`,
        imports: Array.from(importsSet),
        elements: composedElements,
        guardrails: Array.from(guardrailsSet),
        densities: primaryBp.densities,
        starterCode: primaryBp.densities
            ? primaryBp.code.replace('data-ui-skin="modern"', `data-ui-skin="${skinChoice.id}"`)
            : primaryBp.code,
    };
}
