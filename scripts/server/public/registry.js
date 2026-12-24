'use strict';

import {
    CEM_BLUEPRINTS,
    CEM_ELEMENTS,
    CEM_ELEMENTS_BY_TAG,
    CEM_PACKAGE_SIZES,
    CEM_SCHEMA_VERSION,
    CEM_TOKENS,
} from './cem-data.js';

export {
    CEM_BLUEPRINTS,
    CEM_ELEMENTS,
    CEM_ELEMENTS_BY_TAG,
    CEM_PACKAGE_SIZES,
    CEM_SCHEMA_VERSION,
    CEM_TOKENS,
};

const BLUEPRINT_SHORT_NAV = {
    'popup-controls': { navTitle: 'Popup Controls', badge: 'ui' },
    'split-layout': { navTitle: 'Split Layout', badge: 'ui' },
    'toggle-toolbar': { navTitle: 'Toggle Toolbar', badge: 'ui' },
    'tab-panels': { navTitle: 'Tabs', badge: 'ui' },
    'confirm-copy': { navTitle: 'Confirm Copy', badge: 'ui' },

    'status-feedback': { navTitle: 'Status Feedback', badge: 'ui' },
    'segmented-filter': { navTitle: 'Segmented Filter', badge: 'ui' },
    'textarea-field': { navTitle: 'Textarea Field', badge: 'ui' },

    'ide-workbench-shell': { navTitle: 'IDE Workbench', badge: '3-pane' },
    'property-inspector': { navTitle: 'Property Inspector', badge: 'scrub' },
    'tree-graph-sync': { navTitle: 'Tree ↔ Graph Sync', badge: 'sync' },
    'floating-command-toolbar': { navTitle: 'Command Toolbar', badge: 'popup' },
    'schema-flow-builder': { navTitle: 'Schema Flow Builder', badge: 'json' },
};

export const BLUEPRINTS = Object.fromEntries(
    CEM_BLUEPRINTS.map((bp) => [bp.id, bp]),
);

export const NAV_GROUPS = [
    {
        label: 'FOUNDATIONS',
        items: [
            { route: '/overview', title: 'Overview & Taxonomy', tag: '', keywords: 'overview taxonomy nodes elements focus cem llms 规范 分类 焦点' },
            { route: '/styling', title: 'Styling & Tokens', tag: '', keywords: 'styling tokens css part theme modern cyber ide 样式 令牌 换肤' },
        ],
    },
    {
        label: 'BLUEPRINTS',
        items: [
            {
                route: '/blueprints',
                title: 'All Blueprints',
                tag: `${CEM_BLUEPRINTS.length} kits`,
                keywords: 'blueprints templates compositions ide inspector command workflow 蓝图 组合 样板 工作台',
            },
            ...CEM_BLUEPRINTS.map((bp) => {
                const shortMeta = BLUEPRINT_SHORT_NAV[bp.id] || { navTitle: bp.title, badge: bp.recommendedSkin };
                return {
                    id: bp.id,
                    route: `/blueprints/${bp.id}`,
                    title: shortMeta.navTitle,
                    tag: shortMeta.badge,
                    keywords: `${bp.id} ${bp.title} ${bp.titleZh} ${(bp.keywords || []).join(' ')}`,
                };
            }),
        ],
    },
    {
        label: 'DISPLAY',
        items: [
            { id: 'text', route: '/elements/text', title: 'Text', tag: 'v-text', keywords: 'text typography code truncate 文本 排版' },
        ],
    },
    {
        label: 'LAYOUT',
        items: [
            { id: 'panel', route: '/elements/panel', title: 'Panel', tag: 'v-panel', keywords: 'panel box container card header footer 面板 容器' },
            { id: 'divider', route: '/elements/divider', title: 'Divider', tag: 'v-divider', keywords: 'divider separator line dashed 分割线' },
        ],
    },
    {
        label: 'ACTION',
        items: [
            { id: 'button', route: '/elements/button', title: 'Button', tag: 'v-button', keywords: 'button action submit loading 按钮' },
        ],
    },
    {
        label: 'FORMS',
        items: [
            { id: 'input', route: '/elements/input', title: 'Input', tag: 'v-input', keywords: 'input text field clearable 输入框' },
            { id: 'number', route: '/elements/number', title: 'Number', tag: 'v-number', keywords: 'number scrub step spinbutton 数值 拖拽' },
            { id: 'checkbox', route: '/elements/checkbox', title: 'Checkbox', tag: 'v-checkbox', keywords: 'checkbox indeterminate check 复选框 半选' },
            { id: 'switch', route: '/elements/switch', title: 'Switch', tag: 'v-switch', keywords: 'switch toggle boolean 开关' },
            { id: 'select', route: '/elements/select', title: 'Select', tag: 'v-select', keywords: 'select dropdown combobox listbox 下拉选择' },
        ],
    },
    {
        label: 'OVERLAYS',
        items: [
            { id: 'popup', route: '/elements/popup', title: 'Popup', tag: 'v-popup', keywords: 'popup popover top-layer flip shift 浮层' },
        ],
    },
    {
        label: 'ENGINES',
        items: [
            { id: 'tree', route: '/elements/tree', title: 'Tree', tag: 'v-tree', keywords: 'tree virtual scroll outline dnd 树 大纲' },
            { id: 'graph', route: '/elements/graph', title: 'Graph', tag: 'v-graph', keywords: 'graph node canvas flow uml 画布 流程图 类图' },
        ],
    },
];

function buildElementViewFromCEM(cem) {
    const attrNames = new Set(cem.attributes.map((a) => a.name));

    const attrs = [
        ...cem.attributes.map((a) => [
            a.name,
            a.tsType,
            a.values,
            a.default || '—',
            a.description || 'Observed HTML attribute',
        ]),
        ...cem.properties
            .filter((p) => !attrNames.has(p.name))
            .map((p) => [
                `${p.name} (JS)`,
                p.type.text,
                p.readonly ? 'readonly property' : 'DOM Property',
                '—',
                p.description || `Programmatic ${p.name} property`,
            ]),
    ];

    const exportSet = new Set(cem.exportparts || []);
    const parts = [
        ...cem.parts.map((p) => [
            p.name,
            exportSet.has(p.name) ? 'exportparts' : 'CSS Part',
            `::part(${p.name})`,
            '—',
            p.description,
        ]),
        ...cem.slots.map((s) => [
            s.name ? `slot="${s.name}"` : 'default slot',
            'Slot',
            s.name ? `<slot name="${s.name}">` : '<slot>',
            '—',
            s.description,
        ]),
    ];

    const events = [
        ...cem.events.map((ev) => [
            ev.name,
            ev.isNativeEvent ? 'Event' : (ev.bubbles === false ? 'CustomEvent (host)' : 'CustomEvent'),
            ev.detailShape,
            ev.bubbles === false ? 'bubbles: false' : 'bubbles: true',
            ev.description,
        ]),
        ...cem.reflectedStates.map((st) => [
            `[${st}]`,
            'Reflected Attr',
            'boolean',
            'false',
            `Host state attribute [${st}] reflected automatically`,
        ]),
    ];

    if (events.length === 0) {
        events.push([
            '—',
            'Behavior',
            cem.focusModel,
            '—',
            'Passive structural element; emits no interaction events',
        ]);
    }

    return {
        id: cem.id,
        name: cem.title,
        className: cem.className,
        tag: `<${cem.tagName}>`,
        tagName: cem.tagName,
        package: cem.package,
        category: cem.category,
        focusModel: cem.focusModel,
        focusKey: cem.focusKey,
        gzip: `${cem.bundleSize.ownGzipKB} KB gzip`,
        standaloneGzip: cem.bundleSize.standaloneGzipKB ? `${cem.bundleSize.standaloneGzipKB} KB gzip` : null,
        budgetGzip: `${cem.bundleSize.budgetGzipKB} KB`,
        importPath: `import '${cem.imports.subpath}';`,
        pureImport: cem.imports.pure ? `${cem.imports.pure};` : null,
        description: cem.summary,
        attrs,
        parts,
        events,
        methods: cem.methods,
        cem,
    };
}

export const ELEMENTS = Object.fromEntries(
    Object.values(CEM_ELEMENTS).map((cem) => [cem.id, buildElementViewFromCEM(cem)]),
);

export function findNavItemByRoute(route) {
    for (const g of NAV_GROUPS) {
        for (const item of g.items) {
            if (item.route === route) return item;
        }
    }
    return null;
}
