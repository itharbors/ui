'use strict';

import '/primitives/ui-primitives.esm.js';
import { bindRovingFocus, bindToggle } from '/behaviors/controls.mjs';
import { mountControls } from './recipe-controls.mjs';
import { bindPopup } from '/behaviors/popup.mjs';
import { bindSplit } from '/behaviors/split.mjs';
import { mountLayers } from './recipe-layers.mjs';
import { bindDialog } from '/behaviors/dialog.mjs';
import { bindTextarea } from '/behaviors/textarea.mjs';
import { mountActions } from './recipe-actions.mjs';
import '/tree/ui-tree.esm.js';
import '/graph/ui-graph.esm.js';
import { ensureGraphPresets } from './engine-graph.js';
import { assembleBlueprints } from './cem-data.js';
import { BLUEPRINTS, CEM_BLUEPRINTS, CEM_ELEMENTS_BY_TAG } from './registry.js';

function esc(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function attachCopyAction(btn, getText, label = 'Copy') {
    if (!btn) return;
    const prev = btn.textContent;
    btn.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(getText());
            btn.textContent = 'Copied';
        } catch {
            btn.textContent = 'Copy failed';
        }
        setTimeout(() => {
            btn.textContent = label || prev;
        }, 1200);
    });
}

function renderElementChips(tags) {
    return (tags || [])
        .map((tag) => {
            const cem = CEM_ELEMENTS_BY_TAG[tag];
            const routeId = cem ? (cem.pkgFolder === 'tree' ? 'tree' : cem.pkgFolder === 'graph' ? 'graph' : cem.id) : tag.replace(/^v-/, '');
            return `<a class="bp-el-chip" href="#/elements/${esc(routeId)}">&lt;${esc(tag)}&gt;</a>`;
        })
        .join('');
}

export function renderBlueprintsOverview(container) {
    container.innerHTML = `
<div class="foundation-page bp-overview-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">UI Blueprints</h1>
                <span class="tag-chip">${CEM_BLUEPRINTS.length} Compositions</span>
            </div>
            <div class="meta-badges">
                <span class="badge">Live Interactive</span>
                <span class="badge">15 Real &lt;v-*&gt; Only</span>
                <a class="badge badge-mono" href="/blueprints.json" target="_blank" rel="noopener">blueprints.json</a>
            </div>
        </div>
        <p class="page-desc">通用控件与编辑器组合样板。全部基于当前已发布的 15 个真实 <code>&lt;v-*&gt;</code> 原生元素与 <code>@itharbors/ui-themes</code> 构建，随顶栏 <code>Light / Dark</code> 与 <code>Wireframe / Modern / Cyber / IDE</code> 四套皮肤实时联动响应。</p>
        <div class="bp-cli-strip">
            <code>npx @itharbors/ui-cli build "IDE inspector with tree and node graph"</code>
            <button id="bp-ov-copy-cli" class="hdr-btn" type="button">Copy CLI</button>
        </div>
    </div>

    <details id="bp-assembly" class="spec-block"></details>
    <div class="bp-grid">
        ${CEM_BLUEPRINTS.map(
            (bp) => `
        <article class="bp-card" data-bp-card="${esc(bp.id)}">
            <div class="bp-card-head">
                <div>
                    <div class="bp-card-kicker">${esc(bp.category)} · <code>${esc(bp.id)}</code></div>
                    <h2 class="bp-card-title"><a href="#/blueprints/${esc(bp.id)}">${esc(bp.title)}</a></h2>
                    <div class="bp-card-subtitle">${esc(bp.titleZh)}</div>
                </div>
                <div class="bp-card-badges">
                    <span class="badge badge-mono">Skin: ${esc(bp.recommendedSkin)}</span>
                    <span class="badge badge-mono">~${esc(bp.estimatedGzipKB)} KB gzip</span>
                </div>
            </div>
            <p class="bp-card-desc">${esc(bp.summaryZh)}</p>
            <div class="bp-chip-row">${renderElementChips(bp.elements)}</div>
            <div class="bp-card-foot">
                <span class="mono-muted">${bp.packages.length} packages · ${bp.elements.length} elements</span>
                <a class="hdr-btn primary" href="#/blueprints/${esc(bp.id)}">Open Live Stage →</a>
            </div>
        </article>`,
        ).join('')}
    </div>
</div>`;

    attachCopyAction(
        container.querySelector('#bp-ov-copy-cli'),
        () => 'npx @itharbors/ui-cli build "IDE inspector with tree and node graph"',
        'Copy CLI',
    );
    return mountAssembly(container.querySelector('#bp-assembly'));
}

function mountRecipe(root) {
    switch (root.dataset.behavior) {
        case 'controls': return mountControls(root, bindRovingFocus, bindToggle);
        case 'popup': return mountLayers(root, bindPopup);
        case 'split': return bindSplit(root.querySelector('v-divider'));
        case 'textarea': return bindTextarea(root.querySelector('textarea')).dispose;
        case 'actions': return mountActions(root, bindDialog);
    }
}

function mountAssembly(panel) {
    const recipes = CEM_BLUEPRINTS.filter(bp => bp.category === 'Composition');
    panel.innerHTML = `
        <summary>拼装蓝图</summary>
        <p class="page-desc">按顺序添加，可重复使用。增删蓝图会重置示例内容。</p>
        <div class="bp-cli-strip">
            <select class="hdr-btn" aria-label="选择蓝图" id="assembly-id">
                ${recipes.map(bp => `<option value="${esc(bp.id)}">${esc(bp.titleZh)}</option>`).join('')}
            </select>
            <button type="button" class="hdr-btn primary" id="assembly-add">添加</button>
            <select class="hdr-btn" aria-label="布局" id="assembly-layout">
                <option value="stack">纵向堆叠</option><option value="grid">响应式网格</option>
            </select>
            <select class="hdr-btn" aria-label="布局密度" id="assembly-density">
                <option value="auto">跟随皮肤</option><option value="compact">紧凑</option><option value="comfortable">宽松</option>
            </select>
        </div>
        <div id="assembly-result" hidden>
            <div class="ui-row" id="assembly-items"></div>
            <div class="bp-stage-frame" id="assembly-stage"></div>
            <div class="bp-cli-strip">
                <code></code>
                <button class="hdr-btn" type="button" id="assembly-cli">复制命令</button>
                <button class="hdr-btn primary" type="button" id="assembly-copy">复制 HTML</button>
            </div>
            <details><summary>完整代码</summary><pre class="bp-code-pre"><code></code></pre></details>
        </div>`;
    const find = selector => panel.querySelector(selector);
    const stage = find('#assembly-stage');
    const layout = find('#assembly-layout');
    const density = find('#assembly-density');
    const items = find('#assembly-items');
    const command = find('.bp-cli-strip code');
    const source = find('pre code');
    const ids = [];
    let disposers = [];
    function cleanup() {
        for (const dispose of disposers) dispose?.();
        disposers = [];
    }
    function render(remount) {
        if (remount) {
            cleanup();
            stage.replaceChildren();
            items.replaceChildren();
            find('#assembly-result').hidden = !ids.length;
        }
        if (!ids.length) return;
        const page = assembleBlueprints(recipes, ids, layout.value, density.value);
        source.textContent = page.code;
        command.textContent = `npx @itharbors/ui-cli blueprint ${ids.join(' ')} --layout ${layout.value} --density ${density.value} --json`;
        if (!remount) {
            stage.querySelector('.ui-assembly').className = 'ui-assembly ui-' + layout.value;
            for (const el of stage.querySelectorAll('[data-ui-density]')) el.dataset.uiDensity = density.value;
            return;
        }
        ids.forEach((id, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'hdr-btn';
            button.textContent = `${index + 1}. ${BLUEPRINTS[id].titleZh} ×`;
            button.setAttribute('aria-label', '移除 ' + button.textContent);
            button.onclick = () => {
                ids.splice(index, 1);
                render(true);
                (items.children[index] || items.lastElementChild || find('#assembly-add')).focus();
            };
            items.append(button);
        });
        const doc = new DOMParser().parseFromString(page.code, 'text/html');
        stage.append(doc.querySelector('style[data-recipe]'), doc.querySelector('.ui-assembly'));
        disposers = Array.from(stage.querySelectorAll('.ui-recipe'), mountRecipe);
    }
    find('#assembly-add').onclick = () => {
        ids.push(find('#assembly-id').value);
        render(true);
    };
    layout.onchange = density.onchange = () => render(false);
    attachCopyAction(find('#assembly-cli'), () => command.textContent, '复制命令');
    attachCopyAction(find('#assembly-copy'), () => source.textContent, '复制 HTML');
    return cleanup;
}

// ---- Live Interactive Blueprint Stage Mounters ----

function mountIdeWorkbenchStage(stageEl) {
    ensureGraphPresets();

    stageEl.innerHTML = `
<div class="bp-ide-shell">
    <header class="bp-ide-toolbar">
        <v-text weight="bold">RenderGraph IDE</v-text>
        <v-divider orientation="vertical" style="height: 16px;"></v-divider>
        <v-button id="bp-ide-add" size="sm" variant="solid" color="primary"><span slot="prefix">+</span>Add Pass</v-button>
        <v-button id="bp-ide-fit" size="sm">Fit View</v-button>
        <span style="flex: 1;"></span>
        <v-text id="bp-ide-status" size="sm" type="secondary" code>Selected: pass_shader</v-text>
    </header>
    <div class="bp-ide-cols">
        <v-panel id="bp-ide-explorer" class="bp-ide-pane" title="Explorer" bordered padding="none">
            <div class="bp-ide-filter-box">
                <v-input id="bp-ide-filter" type="search" clearable placeholder="Filter passes..."></v-input>
            </div>
            <v-tree id="bp-ide-tree" selection-mode="single"></v-tree>
        </v-panel>

        <div class="bp-ide-canvas">
            <v-graph id="bp-ide-graph" type="wireframe-studio" auto-delete></v-graph>
        </div>

        <v-panel id="bp-ide-inspector" class="bp-ide-pane" title="Inspector" bordered padding="sm">
            <div class="bp-row-between">
                <v-text size="sm" type="secondary">Active Node</v-text>
                <v-text id="bp-ide-node-id" size="sm" type="primary" code>pass_shader</v-text>
            </div>
            <div class="bp-field">
                <v-text size="sm" type="secondary">Title</v-text>
                <v-input id="bp-ide-title" clearable placeholder="Node title"></v-input>
            </div>
            <v-divider dashed>Transform</v-divider>
            <div class="bp-grid-2">
                <v-number id="bp-ide-x" scrub step="10"><span slot="prefix">X</span></v-number>
                <v-number id="bp-ide-y" scrub step="10"><span slot="prefix">Y</span></v-number>
            </div>
            <v-divider dashed>Pipeline Stage</v-divider>
            <div class="bp-field">
                <v-text size="sm" type="secondary">Queue</v-text>
                <v-select id="bp-ide-stage"></v-select>
            </div>
            <v-switch id="bp-ide-enabled" checked>Pass Enabled</v-switch>
        </v-panel>
    </div>
</div>`;

    const $tree = stageEl.querySelector('#bp-ide-tree');
    const $graph = stageEl.querySelector('#bp-ide-graph');
    const $filter = stageEl.querySelector('#bp-ide-filter');
    const $status = stageEl.querySelector('#bp-ide-status');
    const $inspId = stageEl.querySelector('#bp-ide-node-id');
    const $inspTitle = stageEl.querySelector('#bp-ide-title');
    const $inspX = stageEl.querySelector('#bp-ide-x');
    const $inspY = stageEl.querySelector('#bp-ide-y');
    const $inspStage = stageEl.querySelector('#bp-ide-stage');
    const $inspEnabled = stageEl.querySelector('#bp-ide-enabled');

    $inspStage.setOptions([
        { value: 'geometry', label: 'Geometry Queue' },
        { value: 'lighting', label: 'Lighting Pass' },
        { value: 'postfx', label: 'Post-FX Composite' },
    ]);

    let activeId = 'pass_shader';
    let seq = 4;

    const initialGraph = {
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: { snapToGrid: true, snapSize: 10 },
        nodes: {
            cam_in: {
                type: 'node',
                position: { x: -230, y: -45 },
                details: {
                    title: 'Camera GBuffer',
                    stage: 'geometry',
                    enabled: true,
                    meta: [['Stage', 'geometry']],
                    outputs: [{ name: 'gbuf', label: 'gbuf' }],
                },
            },
            pass_shader: {
                type: 'node',
                position: { x: -10, y: -45 },
                details: {
                    title: 'PBR Lighting',
                    stage: 'lighting',
                    enabled: true,
                    meta: [['Stage', 'lighting']],
                    inputs: [{ name: 'in', label: 'gbuf' }],
                    outputs: [{ name: 'hdr', label: 'hdr' }],
                },
            },
            out_frame: {
                type: 'node',
                position: { x: 215, y: -45 },
                details: {
                    title: 'ToneMap Output',
                    stage: 'postfx',
                    enabled: true,
                    meta: [['Stage', 'postfx']],
                    inputs: [{ name: 'hdr', label: 'hdr' }],
                },
            },
        },
        lines: {
            e1: { type: 'orthogonal', details: {}, input: { node: 'cam_in', param: 'gbuf' }, output: { node: 'pass_shader', param: 'in' } },
            e2: { type: 'orthogonal', details: {}, input: { node: 'pass_shader', param: 'hdr' }, output: { node: 'out_frame', param: 'hdr' } },
        },
    };

    const rebuildTree = () => {
        const snap = $graph.exportGraph();
        const children = Object.entries(snap.nodes).map(([id, n]) => ({
            id,
            name: String(n?.details?.title || id),
        }));
        $tree.setTreeData([{ id: 'pipeline_root', name: 'RenderPipeline.graph', fold: false, children }]);
        if (activeId && snap.nodes[activeId]) {
            $tree.setSelectedIds([activeId]);
        }
    };

    const syncInspector = (id) => {
        const node = id ? $graph.getNode(id) : null;
        if (!node) {
            activeId = '';
            $inspId.textContent = 'none';
            $inspTitle.value = '';
            $inspX.value = null;
            $inspY.value = null;
            $status.textContent = 'Selected: none';
            return;
        }
        activeId = id;
        $inspId.textContent = id;
        $inspTitle.value = String(node.details?.title || '');
        $inspX.value = Math.round(node.position?.x || 0);
        $inspY.value = Math.round(node.position?.y || 0);
        $inspStage.value = String(node.details?.stage || 'lighting');
        $inspEnabled.checked = node.details?.enabled !== false;
        $status.textContent = `Selected: ${id}`;
    };

    const mutateActive = (mutator) => {
        if (!activeId) return;
        const snap = $graph.exportGraph();
        const target = snap.nodes[activeId];
        if (!target) return;
        target.details = target.details || {};
        target.position = target.position || { x: 0, y: 0 };
        mutator(target);
        target.details.meta = [
            ['Stage', String(target.details.stage || 'lighting')],
            ['State', target.details.enabled === false ? 'Muted' : 'Active'],
        ];
        $graph.importGraph(snap);
        rebuildTree();
        syncInspector(activeId);
    };

    $graph.importGraph(initialGraph);
    rebuildTree();
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            $graph.fitView(36);
            syncInspector(activeId);
        }),
    );

    $filter.addEventListener('input', (e) => $tree.setFilter(e.detail.value || null));

    $tree.addEventListener('selection-changed', (e) => {
        const picked = e.detail.selectedIds?.[0];
        if (!picked || picked === 'pipeline_root') return;
        $graph.focusNode(picked);
        $graph.queryNodeElement(picked)?.select({ clearLines: true, clearNodes: true });
        syncInspector(picked);
    });

    $graph.addEventListener('selection-changed', (e) => {
        const id = e.detail?.nodes?.[0]?.id || '';
        if (id) {
            $tree.setSelectedIds([id]);
            syncInspector(id);
        }
    });
    $graph.addEventListener('node-position-changed', (e) => {
        if (e.detail?.moveList?.some((m) => m.id === activeId)) {
            syncInspector(activeId);
        }
    });
    $graph.addEventListener('node-connected', (e) => {
        e.detail.line.type = 'orthogonal';
        $graph.addLine(e.detail.line);
    });
    $graph.addEventListener('node-removed', () => {
        rebuildTree();
        const first = Object.keys($graph.exportGraph().nodes)[0] || '';
        syncInspector(first);
    });

    $inspTitle.addEventListener('input', (e) => mutateActive((n) => { n.details.title = e.detail.value; }));
    $inspX.addEventListener('input', (e) => e.detail.value !== null && mutateActive((n) => { n.position.x = e.detail.value; }));
    $inspY.addEventListener('input', (e) => e.detail.value !== null && mutateActive((n) => { n.position.y = e.detail.value; }));
    $inspStage.addEventListener('change', (e) => mutateActive((n) => { n.details.stage = e.detail.value; }));
    $inspEnabled.addEventListener('change', (e) => mutateActive((n) => { n.details.enabled = e.detail.checked; }));

    stageEl.querySelector('#bp-ide-add').addEventListener('click', () => {
        const id = `pass_${seq++}`;
        $graph.addNode(
            {
                type: 'node',
                position: { x: 20 + (seq % 3) * 30, y: 85 },
                details: {
                    title: `Bloom Pass #${seq - 1}`,
                    stage: 'postfx',
                    enabled: true,
                    meta: [['Stage', 'postfx']],
                    inputs: [{ name: 'in', label: 'in' }],
                    outputs: [{ name: 'out', label: 'out' }],
                },
            },
            id,
        );
        rebuildTree();
        syncInspector(id);
    });
    stageEl.querySelector('#bp-ide-fit').addEventListener('click', () => $graph.fitView(36));

    return null;
}

function mountPropertyInspectorStage(stageEl) {
    stageEl.innerHTML = `
<div class="bp-insp-layout">
    <div class="bp-insp-preview" id="bp-insp-preview">
        <div id="bp-insp-box" class="bp-insp-entity">hero_sprite</div>
    </div>

    <v-panel id="bp-insp-panel" title="Entity Inspector" bordered padding="md">
        <div class="bp-stack">
            <div class="bp-field">
                <div class="bp-row-between">
                    <v-text size="sm" type="secondary">Entity ID (identifier)</v-text>
                    <v-text id="bp-id-err" size="sm" type="danger" hidden>Invalid ID</v-text>
                </div>
                <v-input id="bp-prop-id" value="hero_sprite" clearable placeholder="e.g. hero_sprite"></v-input>
            </div>

            <v-divider dashed>Transform (Drag Prefix X/Y/W/H/R)</v-divider>
            <div class="bp-grid-2">
                <v-number id="bp-prop-x" value="0" min="-180" max="180" step="2" scrub><span slot="prefix">X</span><span slot="suffix">px</span></v-number>
                <v-number id="bp-prop-y" value="0" min="-120" max="120" step="2" scrub><span slot="prefix">Y</span><span slot="suffix">px</span></v-number>
                <v-number id="bp-prop-w" value="148" min="48" max="280" step="4" scrub><span slot="prefix">W</span><span slot="suffix">px</span></v-number>
                <v-number id="bp-prop-h" value="92" min="36" max="210" step="4" scrub><span slot="prefix">H</span><span slot="suffix">px</span></v-number>
            </div>
            <div class="bp-row-between">
                <v-number id="bp-prop-rot" value="0" min="-180" max="180" step="5" scrub style="flex: 1;"><span slot="prefix">R</span><span slot="suffix">deg</span></v-number>
                <v-checkbox id="bp-prop-lock">Lock Ratio</v-checkbox>
            </div>

            <v-divider dashed>Material &amp; Flags</v-divider>
            <div class="bp-field">
                <v-text size="sm" type="secondary">Blend Mode</v-text>
                <v-select id="bp-prop-blend" value="normal">
                    <option value="normal">Normal</option>
                    <option value="multiply">Multiply</option>
                    <option value="screen">Screen</option>
                </v-select>
            </div>
            <div class="bp-row-between">
                <v-switch id="bp-prop-visible" checked>Visible</v-switch>
                <v-switch id="bp-prop-outline">Wire Outline</v-switch>
            </div>
        </div>

        <div slot="footer" class="bp-row-between">
            <v-text id="bp-prop-readout" size="sm" type="secondary" code>148x92 @ (0,0)</v-text>
            <v-button id="bp-prop-reset" size="sm">Reset</v-button>
        </div>
    </v-panel>
</div>`;

    const state = {
        id: 'hero_sprite',
        x: 0,
        y: 0,
        w: 148,
        h: 92,
        rot: 0,
        lock: false,
        blend: 'normal',
        visible: true,
        outline: false,
    };

    const $box = stageEl.querySelector('#bp-insp-box');
    const $id = stageEl.querySelector('#bp-prop-id');
    const $err = stageEl.querySelector('#bp-id-err');
    const $x = stageEl.querySelector('#bp-prop-x');
    const $y = stageEl.querySelector('#bp-prop-y');
    const $w = stageEl.querySelector('#bp-prop-w');
    const $h = stageEl.querySelector('#bp-prop-h');
    const $rot = stageEl.querySelector('#bp-prop-rot');
    const $lock = stageEl.querySelector('#bp-prop-lock');
    const $blend = stageEl.querySelector('#bp-prop-blend');
    const $vis = stageEl.querySelector('#bp-prop-visible');
    const $outline = stageEl.querySelector('#bp-prop-outline');
    const $readout = stageEl.querySelector('#bp-prop-readout');

    const syncView = () => {
        $box.textContent = state.id || '(unnamed)';
        $box.style.width = `${state.w}px`;
        $box.style.height = `${state.h}px`;
        $box.style.transform = `translate(${state.x}px, ${state.y}px) rotate(${state.rot}deg)`;
        $box.style.mixBlendMode = state.blend;
        $box.style.opacity = state.visible ? '1' : '0.2';
        $box.style.outline = state.outline ? '2px dashed var(--ui-color-warn)' : 'none';
        $readout.textContent = `${state.w}x${state.h} @ (${state.x},${state.y})`;
    };

    $id.addEventListener('input', (e) => {
        const val = (e.detail?.value || '').trim();
        const valid = /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(val);
        $id.toggleAttribute('invalid', !valid);
        $err.hidden = valid;
        if (valid) state.id = val;
        syncView();
    });

    $x.addEventListener('input', (e) => { if (e.detail.value !== null) { state.x = e.detail.value; syncView(); } });
    $y.addEventListener('input', (e) => { if (e.detail.value !== null) { state.y = e.detail.value; syncView(); } });
    $w.addEventListener('input', (e) => {
        if (e.detail.value === null) return;
        const ratio = state.h / (state.w || 1);
        state.w = e.detail.value;
        if (state.lock) {
            state.h = Math.round(state.w * ratio);
            $h.value = state.h;
        }
        syncView();
    });
    $h.addEventListener('input', (e) => {
        if (e.detail.value === null) return;
        const ratio = state.w / (state.h || 1);
        state.h = e.detail.value;
        if (state.lock) {
            state.w = Math.round(state.h * ratio);
            $w.value = state.w;
        }
        syncView();
    });
    $rot.addEventListener('input', (e) => { if (e.detail.value !== null) { state.rot = e.detail.value; syncView(); } });
    $lock.addEventListener('change', (e) => { state.lock = e.detail.checked; });
    $blend.addEventListener('change', (e) => { state.blend = e.detail.value || 'normal'; syncView(); });
    $vis.addEventListener('change', (e) => { state.visible = e.detail.checked; syncView(); });
    $outline.addEventListener('change', (e) => { state.outline = e.detail.checked; syncView(); });

    stageEl.querySelector('#bp-prop-reset').addEventListener('click', () => {
        Object.assign(state, { id: 'hero_sprite', x: 0, y: 0, w: 148, h: 92, rot: 0, lock: false, blend: 'normal', visible: true, outline: false });
        $id.value = state.id;
        $id.removeAttribute('invalid');
        $err.hidden = true;
        $x.value = 0;
        $y.value = 0;
        $w.value = 148;
        $h.value = 92;
        $rot.value = 0;
        $lock.checked = false;
        $blend.value = 'normal';
        $vis.checked = true;
        $outline.checked = false;
        syncView();
    });

    syncView();
    return null;
}

function mountTreeGraphSyncStage(stageEl) {
    ensureGraphPresets();

    stageEl.innerHTML = `
<div class="bp-sync-shell">
    <div class="bp-sync-left">
        <div class="bp-ide-filter-box">
            <v-input id="bp-sync-search" type="search" clearable placeholder="Filter hierarchy..."></v-input>
        </div>
        <v-tree id="bp-sync-tree" selection-mode="multiple" draggable-items></v-tree>
    </div>
    <div class="bp-sync-right">
        <header class="bp-ide-toolbar">
            <v-button id="bp-sync-add" size="sm" variant="solid" color="primary"><span slot="prefix">+</span>Add Node</v-button>
            <v-button id="bp-sync-fit" size="sm">Fit View</v-button>
            <span style="flex: 1;"></span>
            <v-text id="bp-sync-count" size="sm" type="secondary" code>4 nodes · 3 edges</v-text>
        </header>
        <div class="bp-ide-canvas">
            <v-graph id="bp-sync-graph" type="wireframe-studio" auto-delete></v-graph>
        </div>
        <footer class="bp-sync-foot">
            <v-text id="bp-sync-log" size="sm" type="secondary" code>Ready: select, filter, or drag items across Tree &amp; Graph</v-text>
        </footer>
    </div>
</div>`;

    const $tree = stageEl.querySelector('#bp-sync-tree');
    const $graph = stageEl.querySelector('#bp-sync-graph');
    const $search = stageEl.querySelector('#bp-sync-search');
    const $count = stageEl.querySelector('#bp-sync-count');
    const $log = stageEl.querySelector('#bp-sync-log');

    let nodeOrder = ['ingest_1', 'transform_2', 'validate_3', 'sink_4'];
    let seq = 5;

    $graph.importGraph({
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: { snapToGrid: true, snapSize: 10 },
        nodes: {
            ingest_1: { type: 'node', position: { x: -230, y: -55 }, details: { title: 'Ingest Stream', outputs: [{ name: 'out', label: 'raw' }] } },
            transform_2: { type: 'node', position: { x: -15, y: -90 }, details: { title: 'Normalize AST', inputs: [{ name: 'in', label: 'raw' }], outputs: [{ name: 'out', label: 'ast' }] } },
            validate_3: { type: 'node', position: { x: -15, y: 55 }, details: { title: 'Schema Guard', inputs: [{ name: 'in', label: 'raw' }], outputs: [{ name: 'out', label: 'ok' }] } },
            sink_4: { type: 'node', position: { x: 205, y: -20 }, details: { title: 'Bundle Writer', inputs: [{ name: 'a', label: 'ast' }, { name: 'b', label: 'ok' }] } },
        },
        lines: {
            l1: { type: 'orthogonal', details: {}, input: { node: 'ingest_1', param: 'out' }, output: { node: 'transform_2', param: 'in' } },
            l2: { type: 'orthogonal', details: {}, input: { node: 'ingest_1', param: 'out' }, output: { node: 'validate_3', param: 'in' } },
            l3: { type: 'orthogonal', details: {}, input: { node: 'transform_2', param: 'out' }, output: { node: 'sink_4', param: 'a' } },
        },
    });

    const syncTreeStructure = () => {
        const snap = $graph.exportGraph();
        nodeOrder = nodeOrder.filter((id) => Boolean(snap.nodes[id]));
        for (const id of Object.keys(snap.nodes)) {
            if (!nodeOrder.includes(id)) nodeOrder.push(id);
        }
        $tree.setTreeData(
            nodeOrder.map((id) => ({
                id,
                name: String(snap.nodes[id]?.details?.title || id),
            })),
        );
        $count.textContent = `${Object.keys(snap.nodes).length} nodes · ${Object.keys(snap.lines).length} edges`;
    };

    syncTreeStructure();
    requestAnimationFrame(() => requestAnimationFrame(() => $graph.fitView(38)));

    $search.addEventListener('input', (e) => $tree.setFilter(e.detail.value || null));

    $tree.addEventListener('selection-changed', (e) => {
        const ids = e.detail.selectedIds || [];
        $graph.clearAllBlockSelected();
        $graph.clearAllLineSelected();
        ids.forEach((id, idx) => {
            $graph.queryNodeElement(id)?.select({ clearLines: false, clearNodes: false });
            if (idx === 0) $graph.focusNode(id);
        });
        $log.textContent = `Tree -> Graph selected: [${ids.join(', ')}]`;
    });

    $tree.addEventListener('item-drop', (e) => {
        const { sourceIds = [], targetId, position } = e.detail || {};
        const moving = sourceIds.filter((id) => id !== targetId);
        if (!moving.length) return;
        const rest = nodeOrder.filter((id) => !moving.includes(id));
        const idx = rest.indexOf(targetId);
        const insertAt = position === 'before' ? Math.max(0, idx) : idx + 1;
        rest.splice(insertAt, 0, ...moving);
        nodeOrder = rest;
        syncTreeStructure();
        $tree.setSelectedIds(moving);
        $log.textContent = `Tree reordered: ${moving.join(',')} ${position} ${targetId}`;
    });

    $graph.addEventListener('selection-changed', (e) => {
        const ids = (e.detail?.nodes || []).map((n) => n.id);
        $tree.setSelectedIds(ids);
        if (ids[0]) $tree.scrollToItem(ids[0]);
        $log.textContent = `Graph -> Tree selected: [${ids.join(', ')}]`;
    });

    $graph.addEventListener('node-connected', (e) => {
        e.detail.line.type = 'orthogonal';
        const lineId = $graph.addLine(e.detail.line);
        syncTreeStructure();
        $log.textContent = `Committed edge ${lineId}: ${e.detail.line.input.node} -> ${e.detail.line.output.node}`;
    });

    $graph.addEventListener('node-removed', (e) => {
        syncTreeStructure();
        $log.textContent = `Removed node ${e.detail.id}`;
    });

    stageEl.querySelector('#bp-sync-add').addEventListener('click', () => {
        const id = `stage_${seq++}`;
        $graph.addNode(
            {
                type: 'node',
                position: { x: 40, y: 105 },
                details: { title: `Stage #${seq - 1}`, inputs: [{ name: 'in', label: 'in' }], outputs: [{ name: 'out', label: 'out' }] },
            },
            id,
        );
        syncTreeStructure();
        $tree.setSelectedIds([id]);
        $log.textContent = `Added node ${id}`;
    });
    stageEl.querySelector('#bp-sync-fit').addEventListener('click', () => $graph.fitView(38));

    return null;
}

function mountFloatingCommandStage(stageEl) {
    stageEl.innerHTML = `
<div class="bp-cmd-stage">
    <v-text size="sm" type="secondary">Dashed container below enforces <code>height: 56px; overflow: hidden</code> — <code>&lt;v-popup&gt;</code> escapes cleanly via native Top Layer (<code>popover="manual"</code>):</v-text>

    <div id="bp-cmd-clip-box" class="bp-cmd-clip-box">
        <v-popup id="bp-cmd-popup" open placement="bottom-start" distance="8" flip shift>
            <v-button id="bp-cmd-trigger" slot="anchor" variant="solid" color="primary" size="sm">
                Commands
                <span slot="suffix">⌘K</span>
            </v-button>

            <div id="bp-cmd-panel" class="bp-cmd-panel">
                <v-input id="bp-cmd-search" type="search" clearable placeholder="Filter actions..."></v-input>
                <div id="bp-cmd-items" class="bp-cmd-list"></div>
                <v-divider style="margin: 6px 0;"></v-divider>
                <v-text id="bp-cmd-count" size="sm" type="secondary" code>5 actions matched</v-text>
            </div>
        </v-popup>

        <div class="bp-row-between" style="gap: 10px;">
            <v-select id="bp-cmd-placement" value="bottom-start" style="width: 132px;">
                <option value="bottom-start">bottom-start</option>
                <option value="top-start">top-start</option>
                <option value="right">right</option>
                <option value="bottom-end">bottom-end</option>
            </v-select>
            <v-text id="bp-cmd-last" size="sm" code>Last: none</v-text>
        </div>
    </div>
</div>`;

    const COMMANDS = [
        { id: 'align-x', label: 'Align Nodes Horizontally', shortcut: '⇧A' },
        { id: 'fit-canvas', label: 'Zoom Canvas to Fit', shortcut: '⌘1' },
        { id: 'format-json', label: 'Format Graph Schema JSON', shortcut: '⌥⇧F' },
        { id: 'toggle-grid', label: 'Toggle Snap-to-Grid', shortcut: '⌘G' },
        { id: 'export-svg', label: 'Export Viewport Snapshot', shortcut: '⌘E' },
    ];

    const $popup = stageEl.querySelector('#bp-cmd-popup');
    const $trigger = stageEl.querySelector('#bp-cmd-trigger');
    const $search = stageEl.querySelector('#bp-cmd-search');
    const $list = stageEl.querySelector('#bp-cmd-items');
    const $count = stageEl.querySelector('#bp-cmd-count');
    const $last = stageEl.querySelector('#bp-cmd-last');
    const $placement = stageEl.querySelector('#bp-cmd-placement');

    const renderCommands = (keyword = '') => {
        const q = keyword.trim().toLowerCase();
        const matched = COMMANDS.filter((c) => !q || c.label.toLowerCase().includes(q) || c.id.includes(q));
        $list.replaceChildren();

        for (const cmd of matched) {
            const btn = document.createElement('v-button');
            btn.className = 'bp-cmd-item';
            btn.setAttribute('data-cmd-id', cmd.id);
            btn.setAttribute('variant', 'ghost');
            btn.setAttribute('size', 'sm');
            btn.textContent = cmd.label;
            const kbd = document.createElement('v-text');
            kbd.setAttribute('slot', 'suffix');
            kbd.setAttribute('size', 'sm');
            kbd.setAttribute('type', 'secondary');
            kbd.setAttribute('code', '');
            kbd.textContent = cmd.shortcut;
            btn.appendChild(kbd);
            btn.addEventListener('click', () => {
                $last.textContent = `Last: ${cmd.id}`;
            });
            $list.appendChild(btn);
        }
        $count.textContent = `${matched.length} action(s) matched`;
    };

    renderCommands();
    requestAnimationFrame(() => $popup.reposition());

    $trigger.addEventListener('click', () => {
        $popup.open = !$popup.open;
        if ($popup.open) requestAnimationFrame(() => $search.focus());
    });
    $search.addEventListener('input', (e) => renderCommands(e.detail.value));
    $placement.addEventListener('change', (e) => {
        $popup.setAttribute('placement', e.detail.value || 'bottom-start');
        $popup.reposition();
    });

    const ac = new AbortController();
    document.addEventListener(
        'keydown',
        (e) => {
            if (e.key === 'Escape' && $popup.open) {
                $popup.open = false;
            }
        },
        { signal: ac.signal },
    );
    return () => ac.abort();
}

function mountSchemaFlowBuilderStage(stageEl, { applySkin, applyTheme }) {
    ensureGraphPresets();

    const curTheme = document.documentElement.getAttribute('data-ui-theme') || 'light';
    const curSkin = document.documentElement.getAttribute('data-ui-skin') || 'wireframe';

    stageEl.innerHTML = `
<div class="bp-builder-shell">
    <header class="bp-ide-toolbar">
        <v-select id="bp-flow-preset" value="flow-chart" style="width: 152px;">
            <option value="flow-chart">Flow Chart</option>
            <option value="class-diagram">UML Class Diagram</option>
        </v-select>
        <v-button id="bp-flow-add" size="sm" variant="solid" color="primary"><span slot="prefix">+</span>Add Entity</v-button>
        <v-button id="bp-flow-fit" size="sm">Fit View</v-button>
        <span style="flex: 1;"></span>
        <v-select id="bp-flow-skin" value="${esc(curSkin)}" style="width: 126px;">
            <option value="wireframe">Skin: Wireframe</option>
            <option value="modern">Skin: Modern</option>
            <option value="cyber">Skin: Cyber</option>
            <option value="ide">Skin: IDE</option>
        </v-select>
        <v-switch id="bp-flow-dark" ${curTheme === 'dark' ? 'checked' : ''}>Dark</v-switch>
    </header>
    <div class="bp-builder-cols">
        <div class="bp-ide-canvas">
            <v-graph id="bp-flow-graph" type="flow-chart" auto-delete></v-graph>
        </div>
        <v-panel id="bp-flow-json-pane" class="bp-ide-pane" title="GraphInfo JSON Loop" bordered padding="sm">
            <textarea id="bp-flow-json" class="bp-json-textarea" spellcheck="false"></textarea>
            <div slot="footer" class="bp-row-between">
                <v-text id="bp-flow-meta" size="sm" type="secondary" code>3 nodes · 2 lines</v-text>
                <div style="display: flex; gap: 6px;">
                    <v-button id="bp-flow-export" size="sm">Export</v-button>
                    <v-button id="bp-flow-import" size="sm" variant="solid" color="primary">Import JSON</v-button>
                </div>
            </div>
        </v-panel>
    </div>
</div>`;

    const PRESETS = {
        'flow-chart': {
            version: 1,
            scale: 1,
            offset: { x: 0, y: 0 },
            option: {},
            nodes: {
                start: { type: 'node', position: { x: -200, y: -35 }, details: { label: 'Receive Webhook' } },
                verify: { type: 'node', position: { x: 0, y: -35 }, details: { label: 'Validate Signature' } },
                dispatch: { type: 'node', position: { x: 205, y: -35 }, details: { label: 'Enqueue Worker' } },
            },
            lines: {
                f1: { type: 'curve', details: {}, input: { node: 'start', param: '' }, output: { node: 'verify', param: '' } },
                f2: { type: 'curve', details: {}, input: { node: 'verify', param: '' }, output: { node: 'dispatch', param: '' } },
            },
        },
        'class-diagram': {
            version: 1,
            scale: 1,
            offset: { x: 0, y: 0 },
            option: {},
            nodes: {
                base_el: {
                    type: 'class-node',
                    position: { x: -175, y: -50 },
                    details: {
                        name: 'BaseElement',
                        property: ['+ data: DataManager', '# shadowRoot: ShadowRoot'],
                        function: ['+ registerStyle(css: string): void', '+ reflectState(attr: string, on: boolean): void'],
                    },
                },
                graph_el: {
                    type: 'class-node',
                    position: { x: 165, y: -50 },
                    details: {
                        name: 'GraphElement',
                        property: ['+ geometryCache: Map<string, NodeRect>'],
                        function: ['+ exportGraph(): GraphInfo', '+ importGraph(data: GraphInfo): void'],
                    },
                },
            },
            lines: {
                u1: { type: 'inheritance', details: {}, input: { node: 'graph_el', param: '' }, output: { node: 'base_el', param: '' } },
            },
        },
    };

    const $graph = stageEl.querySelector('#bp-flow-graph');
    const $preset = stageEl.querySelector('#bp-flow-preset');
    const $skin = stageEl.querySelector('#bp-flow-skin');
    const $dark = stageEl.querySelector('#bp-flow-dark');
    const $json = stageEl.querySelector('#bp-flow-json');
    const $meta = stageEl.querySelector('#bp-flow-meta');
    let seq = 4;

    const refreshJson = () => {
        const snap = $graph.exportGraph();
        $json.value = JSON.stringify(snap, null, 2);
        $meta.textContent = `${Object.keys(snap.nodes).length} nodes · ${Object.keys(snap.lines).length} lines`;
    };

    const loadPreset = (type) => {
        $graph.setAttribute('type', type);
        $graph.importGraph(JSON.parse(JSON.stringify(PRESETS[type])));
        refreshJson();
        requestAnimationFrame(() => requestAnimationFrame(() => $graph.fitView(40)));
    };

    loadPreset('flow-chart');

    $preset.addEventListener('change', (e) => loadPreset(e.detail.value || 'flow-chart'));
    $skin.addEventListener('change', (e) => {
        if (typeof applySkin === 'function') applySkin(e.detail.value || 'ide');
    });
    $dark.addEventListener('change', (e) => {
        if (typeof applyTheme === 'function') applyTheme(e.detail.checked ? 'dark' : 'light');
    });

    $graph.addEventListener('node-connected', (e) => {
        const mode = $graph.getAttribute('type');
        if (!e.detail.line.type) {
            e.detail.line.type = mode === 'class-diagram' ? 'association' : 'curve';
        }
        $graph.addLine(e.detail.line);
        refreshJson();
    });
    $graph.addEventListener('node-position-changed', refreshJson);
    $graph.addEventListener('node-removed', refreshJson);
    $graph.addEventListener('line-removed', refreshJson);

    stageEl.querySelector('#bp-flow-add').addEventListener('click', () => {
        const mode = $graph.getAttribute('type');
        const id = `entity_${seq++}`;
        if (mode === 'class-diagram') {
            $graph.addNode(
                {
                    type: 'class-node',
                    position: { x: 0, y: 100 },
                    details: {
                        name: `Service${seq}`,
                        property: ['+ store: Map<string, Item>'],
                        function: ['+ execute(): Promise<void>'],
                    },
                },
                id,
            );
        } else {
            $graph.addNode(
                {
                    type: 'node',
                    position: { x: 0, y: 85 },
                    details: { label: `Step #${seq}` },
                },
                id,
            );
        }
        refreshJson();
    });

    stageEl.querySelector('#bp-flow-fit').addEventListener('click', () => $graph.fitView(40));
    stageEl.querySelector('#bp-flow-export').addEventListener('click', refreshJson);
    stageEl.querySelector('#bp-flow-import').addEventListener('click', () => {
        try {
            const parsed = JSON.parse($json.value);
            $graph.importGraph(parsed);
            refreshJson();
        } catch (err) {
            $meta.textContent = `Invalid JSON: ${err.message}`;
        }
    });

    // Observe root attribute mutations so topbar theme/skin toggles also stay reflected in local controls
    const mo = new MutationObserver(() => {
        const nextTheme = document.documentElement.getAttribute('data-ui-theme') || 'light';
        const nextSkin = document.documentElement.getAttribute('data-ui-skin') || 'wireframe';
        if ($dark.checked !== (nextTheme === 'dark')) $dark.checked = nextTheme === 'dark';
        if ($skin.value !== nextSkin) $skin.value = nextSkin;
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-ui-theme', 'data-ui-skin'] });

    return () => mo.disconnect();
}

const STAGE_MOUNTERS = {
    'ide-workbench-shell': mountIdeWorkbenchStage,
    'property-inspector': mountPropertyInspectorStage,
    'tree-graph-sync': mountTreeGraphSyncStage,
    'floating-command-toolbar': mountFloatingCommandStage,
    'schema-flow-builder': mountSchemaFlowBuilderStage,
};

export function renderBlueprintDetailPage(container, bpId, shellControls = {}) {
    const bp = BLUEPRINTS[bpId];
    if (!bp) {
        window.location.hash = '#/blueprints';
        return null;
    }

    container.innerHTML = `
<div class="studio-page bp-detail-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">${esc(bp.title)}</h1>
                <span class="tag-chip">${esc(bp.id)}</span>
            </div>
            <div class="meta-badges">
                <button id="bp-try-skin" class="hdr-btn" type="button" title="Apply recommended skin">Apply Recommended Skin: ${esc(bp.recommendedSkin)}</button>
                <span class="badge badge-mono">~${esc(bp.estimatedGzipKB)} KB gzip</span>
                <a class="badge badge-mono" href="/blueprints.json" target="_blank" rel="noopener">blueprints.json</a>
            </div>
        </div>
        <p class="page-desc"><strong>${esc(bp.titleZh)}</strong> — ${esc(bp.summaryZh)}</p>
        <div class="bp-cli-strip">
            <code>npx @itharbors/ui-cli blueprint ${esc(bp.id)}</code>
            <button id="bp-copy-cli" class="hdr-btn" type="button">Copy CLI</button>
            <button id="bp-copy-code-top" class="hdr-btn primary" type="button">Copy Full HTML + ESM</button>
        </div>
    </div>

    <div class="studio-tabs" id="bp-switcher-tabs">
        ${CEM_BLUEPRINTS.map(
            (item) =>
                `<a class="scen-tab${item.id === bp.id ? ' active' : ''}" href="#/blueprints/${esc(item.id)}"><span class="scen-dot"></span>${esc(item.id)}</a>`,
        ).join('')}
    </div>

    ${bp.densities ? `<label class="bp-cli-strip">布局密度
        <select class="hdr-btn" id="bp-density">
            ${bp.densities.map(value => `<option value="${esc(value)}">${esc({ auto: '跟随皮肤', compact: '紧凑', comfortable: '宽松' }[value])}</option>`).join('')}
        </select>
    </label>` : ''}
    <section class="bp-stage-frame" id="bp-live-stage" data-blueprint-id="${esc(bp.id)}"></section>

    <div class="bp-detail-grid">
        <section class="spec-block">
            <h2>1. Element Roles &amp; Packages (${bp.elements.length} Registered Elements)</h2>
            <div class="card-box">
                <table class="bp-table">
                    <thead>
                        <tr>
                            <th>Element</th>
                            <th>Package</th>
                            <th>Focus Model</th>
                            <th>Net Gzip</th>
                            <th>Role in Blueprint</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${bp.elements
                            .map((tag) => {
                                const cem = CEM_ELEMENTS_BY_TAG[tag];
                                const routeId = cem
                                    ? cem.pkgFolder === 'tree'
                                        ? 'tree'
                                        : cem.pkgFolder === 'graph'
                                          ? 'graph'
                                          : cem.id
                                    : tag.replace(/^v-/, '');
                                return `
                        <tr>
                            <td class="col-name"><a href="#/elements/${esc(routeId)}">&lt;${esc(tag)}&gt;</a></td>
                            <td class="col-mono">${esc(cem ? cem.package : '')}</td>
                            <td class="col-mono">${esc(cem ? cem.focusModel : '')}</td>
                            <td class="col-mono">${esc(cem ? `${cem.bundleSize.ownGzipKB} KB` : '')}</td>
                            <td>${esc((bp.elementRoles && bp.elementRoles[tag]) || (cem ? cem.summary : ''))}</td>
                        </tr>`;
                            })
                            .join('')}
                    </tbody>
                </table>
            </div>
        </section>

        <section class="spec-block">
            <h2>2. Web Components Architecture Guardrails</h2>
            <ul class="bp-guardrail-list">
                ${(bp.guardrails || []).map((g) => `<li>${esc(g)}</li>`).join('')}
            </ul>
        </section>
    </div>

    <section class="spec-block">
        <div class="bp-row-between">
            <h2 style="margin: 0;">3. Standalone Runnable HTML + ESM Template</h2>
            <button id="bp-copy-code-bot" class="hdr-btn primary" type="button">Copy Full HTML + ESM</button>
        </div>
        <div class="bp-code-card">
            <pre class="bp-code-pre"><code>${esc(bp.code)}</code></pre>
        </div>
    </section>
</div>`;

    const $trySkin = container.querySelector('#bp-try-skin');
    if ($trySkin && typeof shellControls.applySkin === 'function') {
        $trySkin.addEventListener('click', () => shellControls.applySkin(bp.recommendedSkin));
    }

    const cli = container.querySelector('.bp-cli-strip code');
    const source = container.querySelector('.bp-code-pre code');
    attachCopyAction(
        container.querySelector('#bp-copy-cli'),
        () => cli.textContent,
        'Copy CLI',
    );
    attachCopyAction(container.querySelector('#bp-copy-code-top'), () => source.textContent, 'Copy Full HTML + ESM');
    attachCopyAction(container.querySelector('#bp-copy-code-bot'), () => source.textContent, 'Copy Full HTML + ESM');

    const $stage = container.querySelector('#bp-live-stage');
    if (bp.category === 'Composition') {
        const doc = new DOMParser().parseFromString(bp.code, 'text/html');
        const root = doc.querySelector('.ui-recipe');
        $stage.append(doc.querySelector('style[data-recipe]'), root);
        const density = container.querySelector('#bp-density');
        density?.addEventListener('change', () => {
            const value = density.value;
            if (!bp.densities.includes(value)) return;
            root.dataset.uiDensity = value;
            source.textContent = bp.code.replace('data-ui-density="auto"', `data-ui-density="${value}"`);
            cli.textContent = `npx @itharbors/ui-cli blueprint ${bp.id}` +
                (value === 'auto' ? '' : ` --density ${value}`);
        });
        return mountRecipe(root);
    }
    const mounter = STAGE_MOUNTERS[bp.id];
    return typeof mounter === 'function' ? mounter($stage, shellControls) : null;
}
