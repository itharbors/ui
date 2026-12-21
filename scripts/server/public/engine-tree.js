'use strict';

import '/tree/ui-tree.esm.js';
import { initCustomElement } from '/tree/custom.esm.js';

function ts() {
    return new Date().toTimeString().slice(0, 8);
}

function buildHierarchyData() {
    return [
        {
            id: 'root',
            name: '@itharbors/ui',
            fold: false,
            children: [
                {
                    id: 'docs',
                    name: 'docs',
                    fold: false,
                    children: [
                        { id: 'docs/overview', name: 'overview.md' },
                        { id: 'docs/taxonomy', name: 'taxonomy.md' },
                        { id: 'docs/preview', name: 'preview-site.md' },
                    ],
                },
                {
                    id: 'element',
                    name: 'element',
                    fold: false,
                    children: [
                        {
                            id: 'core',
                            name: 'core',
                            fold: false,
                            children: [
                                { id: 'core/element', name: 'element.ts' },
                                { id: 'core/cache', name: 'shadow-cache.ts' },
                                { id: 'core/theme', name: 'theme.ts' },
                            ],
                        },
                        {
                            id: 'primitives',
                            name: 'primitives',
                            fold: false,
                            children: [
                                { id: 'prim/button', name: 'button/element.ts' },
                                { id: 'prim/input', name: 'input/element.ts' },
                                { id: 'prim/number', name: 'number/element.ts' },
                                { id: 'prim/popup', name: 'popup/element.ts' },
                                { id: 'prim/select', name: 'select/element.ts' },
                            ],
                        },
                        {
                            id: 'tree',
                            name: 'tree',
                            fold: true,
                            children: [
                                { id: 'tree/el', name: 'element-tree.ts' },
                                { id: 'tree/item', name: 'element-item.ts' },
                            ],
                        },
                        {
                            id: 'graph',
                            name: 'graph',
                            fold: true,
                            children: [
                                { id: 'graph/el', name: 'element/graph/index.ts' },
                                { id: 'graph/mgr', name: 'manager.ts' },
                            ],
                        },
                    ],
                },
                { id: 'pkg', name: 'package.json', disabled: true },
            ],
        },
    ];
}

function buildFlatStressData(total) {
    const out = [];
    for (let i = 0; i < total; i++) {
        out.push({ id: `row-${i}`, name: `SceneEntity_${String(i).padStart(6, '0')}.prefab` });
    }
    return out;
}

const TREE_API_TABS = {
    methods: [
        ['setTreeData(list)', 'void', 'TreeItem[]', '—', 'Flattens nested tree into O(1) cacheList + idMap'],
        ['setFilter(query)', 'void', 'string | fn | null', 'null', 'Filters nodes while preserving ancestor chains'],
        ['scrollToItem(id)', 'void', 'string', '—', 'Scrolls virtual viewport directly to node ID'],
        ['registerUpdateItem(fn)', 'void', '($item, data) => void', '—', 'Customizes pooled <v-tree-item> DOM slice'],
        ['registerStyle(css)', 'void', 'string', '—', 'Injects Constructable Stylesheet into Shadow DOM'],
    ],
    attrs: [
        ['selection-mode', 'string', 'single | multiple | none', "'single'", 'Controls click/Ctrl/Shift selection behavior'],
        ['draggable-items', 'boolean', 'true | false', 'false', 'Enables controlled drag-and-drop intents'],
        ['line-height', 'number', 'px', '24', 'Row height used for virtual scroll math'],
    ],
    events: [
        ['selection-changed', 'CustomEvent', '{ selectedIds, items }', '—', 'Fired whenever selection changes'],
        ['fold-changed', 'CustomEvent', '{ id, fold }', '—', 'Fired on expand/collapse arrow or ←/→'],
        ['item-drop', 'Cancelable', '{ dragIds, targetId, position }', '—', 'Controlled DnD drop intent (before/inside/after)'],
    ],
};

export function renderTreeStudio(container) {
    let scenario = 'hierarchy';
    let stressCount = 100000;
    let apiTab = 'methods';

    container.innerHTML = `
<div class="studio-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">Tree</h1>
                <span class="tag-chip">&lt;v-tree&gt;</span>
            </div>
            <div class="meta-badges">
                <span class="badge badge-focus-roving">Composite-Roving-Focus</span>
                <span class="badge">Engine</span>
                <span class="badge badge-mono">@itharbors/ui-tree</span>
            </div>
        </div>
    </div>

    <div class="studio-tabs" id="t-scen-tabs">
        <button class="scen-tab active" data-tscen="hierarchy" type="button"><span class="scen-dot"></span>Hierarchy &amp; DnD</button>
        <button class="scen-tab" data-tscen="stress" type="button"><span class="scen-dot"></span>100k Virtual Scroll</button>
        <button class="scen-tab" data-tscen="custom" type="button"><span class="scen-dot"></span>Custom Slot Template</button>
    </div>

    <div class="studio-frame">
        <div class="studio-toolbar">
            <v-input id="t-filter" placeholder="Filter nodes..." clearable style="width:170px;min-width:130px;"></v-input>
            <label class="tb-label">Select:
                <v-select id="t-selmode" style="width:108px;min-width:94px;"></v-select>
            </label>
            <v-checkbox id="t-dnd" checked>Drag &amp; Drop</v-checkbox>
            <span id="t-stress-bar" hidden style="display:inline-flex;align-items:center;gap:4px;">
                <span class="tb-sep"></span>
                <button class="seg-btn" data-tcnt="1000" type="button">1k</button>
                <button class="seg-btn" data-tcnt="10000" type="button">10k</button>
                <button class="seg-btn active" data-tcnt="100000" type="button">100k</button>
            </span>
            <span class="tb-spacer"></span>
            <span id="t-kpi" class="tb-kpi">Total: — | DOM Pool: —</span>
            <v-button id="t-jump" size="sm">Scroll #50k</v-button>
        </div>

        <div class="studio-body">
            <div class="studio-tree-wrap" id="t-stage-wrap"></div>
            <aside class="studio-right">
                <div class="inspector-pane">
                    <h3 class="pane-title"><span>Selected Item Inspector</span></h3>
                    <div class="insp-field">
                        <span class="insp-label">Item ID</span>
                        <div class="port-chip" id="t-insp-id">none</div>
                    </div>
                    <div class="insp-field">
                        <span class="insp-label">Name / Label</span>
                        <div class="port-chip" id="t-insp-name">—</div>
                    </div>
                    <div class="insp-field">
                        <span class="insp-label">DOM Pool Metrics</span>
                        <div class="port-chip" id="t-insp-pool">—</div>
                    </div>
                </div>
                <div class="console-pane">
                    <h3 class="pane-title"><span>Live Event Console</span><button id="t-log-clear" class="console-clear-btn" type="button">Clear</button></h3>
                    <div id="t-log-list" class="console-list"></div>
                </div>
            </aside>
        </div>
    </div>

    <div class="api-section">
        <div class="api-tabs" id="t-api-tabs">
            <button class="u-tab active" data-tat="methods" type="button">Methods &amp; API</button>
            <button class="u-tab" data-tat="attrs" type="button">Attributes</button>
            <button class="u-tab" data-tat="events" type="button">Events</button>
        </div>
        <div class="api-table-wrap">
            <table class="bp-table">
                <thead><tr><th>Name</th><th>Type</th><th>Values / Detail</th><th>Default</th><th>Description</th></tr></thead>
                <tbody id="t-api-body"></tbody>
            </table>
        </div>
    </div>
</div>`;

    const $wrap = container.querySelector('#t-stage-wrap');
    const $filter = container.querySelector('#t-filter');
    const $selMode = container.querySelector('#t-selmode');
    const $dnd = container.querySelector('#t-dnd');
    const $stressBar = container.querySelector('#t-stress-bar');
    const $kpi = container.querySelector('#t-kpi');
    const $inspId = container.querySelector('#t-insp-id');
    const $inspName = container.querySelector('#t-insp-name');
    const $inspPool = container.querySelector('#t-insp-pool');
    const $logList = container.querySelector('#t-log-list');
    const $jump = container.querySelector('#t-jump');

    $selMode.setOptions([
        { value: 'single', label: 'single' },
        { value: 'multiple', label: 'multiple' },
        { value: 'none', label: 'none' },
    ]);
    $selMode.value = 'multiple';

    let $tree = null;
    const pushLog = (ev, msg) => {
        const div = document.createElement('div');
        div.className = 'console-line';
        div.innerHTML = `<span class="console-ts">${ts()}</span><span class="console-ev">${ev}</span> | ${msg}`;
        $logList.prepend(div);
        while ($logList.children.length > 40) $logList.lastChild.remove();
    };
    container.querySelector('#t-log-clear').addEventListener('click', () => ($logList.textContent = ''));

    const updateMetrics = (totalCount) => {
        const poolCount = $tree?.shadowRoot?.querySelectorAll('v-tree-item').length || 0;
        $kpi.textContent = `Total: ${totalCount.toLocaleString()} | DOM Pool: ${poolCount}`;
        if (totalCount > poolCount && totalCount > 0) {
            const pct = (((totalCount - poolCount) / totalCount) * 100).toFixed(2);
            $inspPool.textContent = `${poolCount} DOM nodes (${pct}% saved)`;
        } else {
            $inspPool.textContent = `${poolCount} DOM slots (all ${totalCount} rows fit)`;
        }
    };

    const mountTreeScenario = (next) => {
        scenario = next;
        container.querySelectorAll('[data-tscen]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-tscen') === next));
        $stressBar.hidden = next !== 'stress';
        $stressBar.style.display = next === 'stress' ? 'inline-flex' : 'none';
        $jump.style.display = next === 'stress' ? '' : 'none';

        const el = document.createElement('v-tree');
        el.setAttribute('selection-mode', $selMode.value || 'multiple');
        el.toggleAttribute('draggable-items', $dnd.checked && next === 'hierarchy');

        if (next === 'custom') {
            el.innerHTML = `
                <v-tree-item>
                    <span ref="tab"></span>
                    <svg ref="arrow" width="12" height="12" viewBox="0 0 512 512"><path fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="48" d="M112 184l144 144 144-144"/></svg>
                    <span ref="name"></span>
                    <span ref="right"></span>
                </v-tree-item>`;
        }

        $wrap.replaceChildren(el);
        $tree = el;

        let totalCount = 0;
        if (next === 'hierarchy') {
            el.setTreeData(buildHierarchyData());
            totalCount = 19;
        } else if (next === 'stress') {
            el.setTreeData(buildFlatStressData(stressCount));
            totalCount = stressCount;
        } else if (next === 'custom') {
            initCustomElement(el);
            totalCount = 5;
        }

        el.addEventListener('selection-changed', (e) => {
            const ids = e.detail?.selectedIds || [];
            const first = e.detail?.items?.[0];
            $inspId.textContent = ids.length ? ids.join(', ') : 'none';
            $inspName.textContent = first?.name || '—';
            pushLog('selection-changed', `[${ids.length}] ${ids.slice(0, 3).join(', ')}`);
        });
        el.addEventListener('fold-changed', (e) => {
            pushLog('fold-changed', `${e.detail?.id} fold=${e.detail?.fold}`);
        });
        el.addEventListener('item-drop', (e) => {
            pushLog('item-drop', `${e.detail?.dragIds?.join(',')} → ${e.detail?.targetId} (${e.detail?.position})`);
        });

        requestAnimationFrame(() => updateMetrics(totalCount));
        pushLog('scenario-loaded', `${next} (${totalCount.toLocaleString()} nodes)`);
    };

    container.querySelectorAll('[data-tscen]').forEach((b) => b.addEventListener('click', () => mountTreeScenario(b.getAttribute('data-tscen'))));
    $stressBar.querySelectorAll('[data-tcnt]').forEach((b) => {
        b.addEventListener('click', () => {
            stressCount = Number(b.getAttribute('data-tcnt'));
            $stressBar.querySelectorAll('[data-tcnt]').forEach((x) => x.classList.toggle('active', x === b));
            mountTreeScenario('stress');
        });
    });

    $filter.addEventListener('input', (e) => $tree?.setFilter?.(e.detail.value || null));
    $selMode.addEventListener('change', (e) => $tree?.setAttribute('selection-mode', e.detail.value || 'single'));
    $dnd.addEventListener('change', (e) => $tree?.toggleAttribute('draggable-items', e.detail.checked));
    $jump.addEventListener('click', () => {
        const idx = Math.min(50000, stressCount - 1);
        $tree?.scrollToItem?.(`row-${idx}`);
        pushLog('scrollToItem', `row-${idx}`);
    });

    const $apiBody = container.querySelector('#t-api-body');
    const renderApi = () => {
        $apiBody.innerHTML = TREE_API_TABS[apiTab]
            .map(([n, t, v, d, desc]) => `<tr><td class="col-name">${n}</td><td class="col-mono">${t}</td><td class="col-mono">${v}</td><td class="col-mono">${d}</td><td>${desc}</td></tr>`)
            .join('');
    };
    container.querySelectorAll('#t-api-tabs .u-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            apiTab = btn.getAttribute('data-tat');
            container.querySelectorAll('#t-api-tabs .u-tab').forEach((x) => x.classList.toggle('active', x === btn));
            renderApi();
        });
    });
    renderApi();

    requestAnimationFrame(() => mountTreeScenario('hierarchy'));
}
