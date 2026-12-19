'use strict';

import {
    registerNode,
    registerLine,
    registerGraphOption,
    registerGraphFilter,
} from '/graph/ui-graph.esm.js';
import { data as flowSampleData } from '/graph/flow-data.esm.js';
import { data as classSampleData } from '/graph/class-data.esm.js';

let presetsRegistered = false;

function getAngle(x1, y1, x2, y2) {
    return (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
}

function isDarkTheme() {
    return document.documentElement.getAttribute('data-ui-theme') === 'dark';
}

function ensureGraphPresets() {
    if (presetsRegistered) return;
    presetsRegistered = true;

    // 1. Wireframe Studio (uses built-in ('*', 'node') & ('*', 'text') + crisp dot-matrix passthrough!)
    registerGraphOption('wireframe-studio', {
        backgroundColor: 'transparent',
        gridSize: 0,
        showOriginPoint: true,
        originPointColor: 'rgba(113, 113, 122, 0.35)',
        snapToGrid: true,
        snapSize: 10,
    });

    // Enhanced wireframe node visuals matching preview-site-complex-graph.jpg
    registerNode('wireframe-studio', 'node', {
        template: `
            <div class="card" part="base">
                <header class="hd" part="header">
                    <div class="title"></div>
                    <div class="sub"></div>
                </header>
                <div class="kv" part="body"></div>
                <div class="ports" part="ports">
                    <div class="col inputs"></div>
                    <div class="col outputs"></div>
                </div>
            </div>
        `,
        style: `
            :host {
                display: block;
                min-width: 156px;
                background: var(--ui-color-surface, #fff);
                color: var(--ui-color-text, #09090b);
                border: 1px solid var(--ui-color-border, #d4d4d8);
                border-radius: 6px;
                font-family: Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif;
                font-size: 12px;
                box-sizing: border-box;
                user-select: none;
                cursor: grab;
                transition: border-color 0.12s;
            }
            :host(:hover) { border-color: #71717a; }
            :host([selected]) {
                border-color: var(--ui-color-primary, #1677ff);
                box-shadow: 0 0 0 1px var(--ui-color-primary, #1677ff);
            }
            :host([selected])::after {
                content: "";
                position: absolute;
                inset: -3px;
                pointer-events: none;
                background:
                    linear-gradient(var(--ui-color-primary, #1677ff), var(--ui-color-primary, #1677ff)) left top/6px 6px no-repeat,
                    linear-gradient(var(--ui-color-primary, #1677ff), var(--ui-color-primary, #1677ff)) right top/6px 6px no-repeat,
                    linear-gradient(var(--ui-color-primary, #1677ff), var(--ui-color-primary, #1677ff)) left bottom/6px 6px no-repeat,
                    linear-gradient(var(--ui-color-primary, #1677ff), var(--ui-color-primary, #1677ff)) right bottom/6px 6px no-repeat;
            }
            .hd {
                padding: 8px 12px;
                border-bottom: 1px solid var(--ui-color-border, #e4e4e7);
                background: var(--ui-color-surface-hover, #f4f4f5);
                border-radius: 5px 5px 0 0;
            }
            .title { font-weight: 600; line-height: 1.25; }
            .sub {
                margin-top: 2px;
                font-family: "JetBrains Mono", ui-monospace, monospace;
                font-size: 10.5px;
                color: var(--ui-color-text-secondary, #71717a);
            }
            .kv { padding: 6px 12px; border-bottom: 1px solid var(--ui-color-border, #e4e4e7); display: flex; flex-direction: column; gap: 4px; }
            .kv:empty { display: none; }
            .kv-row { display: flex; justify-content: space-between; gap: 16px; font-size: 11px; }
            .kv-k { color: var(--ui-color-text-secondary, #71717a); }
            .kv-v { font-weight: 600; }
            .ports {
                position: relative;
                display: flex;
                justify-content: space-between;
                min-height: 26px;
                padding: 6px 0;
                gap: 12px;
            }
            .ports[hidden] { display: none; }
            .col { display: flex; flex-direction: column; gap: 8px; }
            .port-row { display: flex; align-items: center; gap: 6px; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10px; color: var(--ui-color-text-secondary, #71717a); line-height: 12px; }
            .col.outputs .port-row { justify-content: flex-end; }
            .port-lbl { padding: 0 8px; }
            v-graph-node-param {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                background: #71717a;
                border: 1.5px solid var(--ui-color-surface, #fff);
                box-sizing: border-box;
                cursor: crosshair;
                flex-shrink: 0;
            }
            v-graph-node-param[direction="input"] { transform: translateX(-50%); }
            v-graph-node-param[direction="output"] { transform: translateX(50%); }
            v-graph-node-param:hover,
            :host([selected]) v-graph-node-param {
                background: var(--ui-color-primary, #1677ff);
            }
        `,
        onInit() {
            this.bindDefaultMoveEvent();
        },
        onUpdate(details) {
            const sr = this.shadowRoot;
            const $title = sr.querySelector('.title');
            const $sub = sr.querySelector('.sub');
            const $kv = sr.querySelector('.kv');
            const $ports = sr.querySelector('.ports');
            const $inCol = sr.querySelector('.inputs');
            const $outCol = sr.querySelector('.outputs');

            $title.textContent = String(details?.title ?? details?.label ?? 'Node');
            $sub.textContent = `ID: ${this.getAttribute('node-uuid') || ''}`;

            $kv.replaceChildren();
            if (Array.isArray(details?.meta)) {
                for (const [k, v] of details.meta) {
                    const row = document.createElement('div');
                    row.className = 'kv-row';
                    const ek = document.createElement('span');
                    ek.className = 'kv-k';
                    ek.textContent = String(k);
                    const ev = document.createElement('span');
                    ev.className = 'kv-v';
                    ev.textContent = String(v);
                    row.append(ek, ev);
                    $kv.appendChild(row);
                }
            } else if (details?.content) {
                const row = document.createElement('div');
                row.className = 'kv-row';
                row.textContent = String(details.content);
                $kv.appendChild(row);
            }

            const renderPorts = ($col, list, dir) => {
                $col.replaceChildren();
                for (const raw of list || []) {
                    const item = typeof raw === 'string' ? { name: raw, label: raw } : raw;
                    if (!item?.name) continue;
                    const r = document.createElement('div');
                    r.className = 'port-row';
                    const p = document.createElement('v-graph-node-param');
                    p.setAttribute('name', item.name);
                    p.setAttribute('direction', dir);
                    p.setAttribute('role', item.role || (dir === 'input' ? 'left' : 'right'));
                    if (item.type) p.setAttribute('type', item.type);
                    const lbl = document.createElement('span');
                    lbl.className = 'port-lbl';
                    lbl.textContent = item.label || item.name;
                    if (dir === 'input') r.append(p, lbl);
                    else r.append(lbl, p);
                    $col.appendChild(r);
                }
            };
            renderPorts($inCol, details?.inputs, 'input');
            renderPorts($outCol, details?.outputs, 'output');
            const hasPorts = (details?.inputs?.length || 0) + (details?.outputs?.length || 0) > 0;
            $ports.toggleAttribute('hidden', !hasPorts);
            if (hasPorts) this.bindDefaultParamEvent();
        },
    });

    // 2. Flow Chart preset (adaptive Light/Dark Swiss tokens)
    registerGraphOption('flow-chart', { backgroundColor: 'transparent', gridSize: 0, showOriginPoint: true, originPointColor: 'rgba(113,113,122,0.25)' });
    registerLine('flow-chart', 'curve', {
        template: `<path class="stroke" d=""></path><path class="background" d=""></path><polygon points=""></polygon>`,
        style: `
            g[type="curve"] > path.stroke { fill: none; stroke: var(--ui-color-text-secondary, #71717a); stroke-width: 1.5px; }
            g[type="curve"] > path.background { fill: none; stroke: transparent; stroke-width: 10px; cursor: pointer; }
            g[type="curve"] > polygon { fill: var(--ui-color-surface, #fff); stroke: var(--ui-color-text-secondary, #71717a); stroke-width: 1.5px; }
            g[type="curve"][selected] > path.stroke, g[type="curve"]:hover > path.stroke,
            g[type="curve"][selected] > polygon, g[type="curve"]:hover > polygon { stroke: var(--ui-color-primary, #1677ff); }
        `,
        updateSVGPath($g, _scale, info) {
            info.transform(!info.line.input.param ? 'shortest' : 'normal', !info.line.output.param ? 'shortest' : 'normal');
            const angle = getAngle(info.x1, info.y1, info.x2, info.y2);
            const a = 10 * Math.cos(((180 - angle) * Math.PI) / 180);
            const b = 10 * Math.sin(((180 - angle) * Math.PI) / 180);
            const dStr = `M${info.x1},${info.y1} L${info.x2 + a},${info.y2 - b}`;
            const ps = $g.querySelectorAll('path');
            ps[0]?.setAttribute('d', dStr);
            ps[1]?.setAttribute('d', dStr);
            const poly = $g.querySelector('polygon');
            poly?.setAttribute('points', `${info.x2},${info.y2} ${info.x2 + 5},${info.y2 - 9} ${info.x2 - 5},${info.y2 - 9}`);
            poly?.setAttribute('style', `transform-origin:${info.x2}px ${info.y2}px;transform:rotate(${angle - 90}deg)`);
        },
    });
    registerNode('flow-chart', 'node', {
        template: `<section class="content"></section>`,
        style: `
            :host { background: var(--ui-color-surface, #fff); border: 1px solid var(--ui-color-border, #d4d4d8); border-radius: 6px; color: var(--ui-color-text, #09090b); font-size: 12.5px; user-select: none; cursor: grab; }
            :host(:hover) { border-color: #71717a; }
            :host([selected]) { border-color: var(--ui-color-primary, #1677ff); box-shadow: 0 0 0 1px var(--ui-color-primary, #1677ff); }
            section { padding: 8px 14px; white-space: nowrap; }
        `,
        onInit() { this.bindDefaultMoveEvent(); },
        onUpdate(d) { this.shadowRoot.querySelector('.content').textContent = String(d?.label ?? ''); },
    });

    // 3. UML Class Diagram preset
    registerGraphOption('class-diagram', { backgroundColor: 'transparent', gridSize: 0, showOriginPoint: false });
    const makeUML = (lineType, opts) => ({
        template: `<path class="stroke" d=""></path><path class="background" d=""></path><polygon points=""></polygon>`,
        style: `
            g[type="${lineType}"] > path.stroke { fill: none; stroke: var(--ui-color-text-secondary, #71717a); stroke-width: 1.5px; ${opts.dashed ? 'stroke-dasharray: 5,4;' : ''} }
            g[type="${lineType}"] > path.background { fill: none; stroke: transparent; stroke-width: 10px; cursor: pointer; }
            g[type="${lineType}"] > polygon { fill: ${opts.filled ? 'var(--ui-color-text-secondary, #71717a)' : 'var(--ui-color-surface, #fff)'}; stroke: var(--ui-color-text-secondary, #71717a); stroke-width: 1.5px; }
            g[type="${lineType}"][selected] > path.stroke, g[type="${lineType}"]:hover > path.stroke { stroke: var(--ui-color-primary, #1677ff); }
        `,
        updateSVGPath($g, _scale, info) {
            info.transform(!info.line.input.param ? 'shortest' : 'normal', !info.line.output.param ? 'shortest' : 'normal');
            const angle = getAngle(info.x1, info.y1, info.x2, info.y2);
            const a = opts.tip * Math.cos(((180 - angle) * Math.PI) / 180);
            const b = opts.tip * Math.sin(((180 - angle) * Math.PI) / 180);
            const dStr = `M${info.x1},${info.y1} L${info.x2 + a},${info.y2 - b}`;
            const ps = $g.querySelectorAll('path');
            ps[0]?.setAttribute('d', dStr);
            ps[1]?.setAttribute('d', dStr);
            const { x2: x, y2: y } = info;
            const pts = opts.diamond
                ? `${x},${y} ${x + 5},${y - 9} ${x},${y - 18} ${x - 5},${y - 9}`
                : `${x},${y} ${x + 5},${y - 9} ${x - 5},${y - 9}`;
            const poly = $g.querySelector('polygon');
            poly?.setAttribute('points', pts);
            poly?.setAttribute('style', `transform-origin:${x}px ${y}px;transform:rotate(${angle - 90}deg)`);
        },
    });
    registerLine('class-diagram', 'inheritance', makeUML('inheritance', { tip: 9 }));
    registerLine('class-diagram', 'realization', makeUML('realization', { dashed: true, tip: 9 }));
    registerLine('class-diagram', 'association', makeUML('association', { filled: true, tip: 9 }));
    registerLine('class-diagram', 'aggregation', makeUML('aggregation', { diamond: true, tip: 18 }));
    registerLine('class-diagram', 'composition', makeUML('composition', { diamond: true, filled: true, tip: 18 }));
    registerLine('class-diagram', 'dependency', makeUML('dependency', { dashed: true, filled: true, tip: 9 }));

    registerNode('class-diagram', 'class-node', {
        template: `<header class="n"></header><section class="p"></section><section class="f"></section>`,
        style: `
            :host { background: var(--ui-color-surface, #fff); border: 1px solid var(--ui-color-border, #d4d4d8); border-radius: 6px; color: var(--ui-color-text, #09090b); font-size: 11.5px; white-space: nowrap; user-select: none; cursor: grab; }
            :host([selected]) { border-color: var(--ui-color-primary, #1677ff); box-shadow: 0 0 0 1px var(--ui-color-primary, #1677ff); }
            header { padding: 6px 12px; font-weight: 700; text-align: center; background: var(--ui-color-surface-hover, #f4f4f5); border-radius: 5px 5px 0 0; }
            section { border-top: 1px solid var(--ui-color-border, #e4e4e7); padding: 4px 10px; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10.5px; color: var(--ui-color-text-secondary, #52525b); }
            section:empty { display: none; }
        `,
        onInit() { this.bindDefaultMoveEvent(); },
        onUpdate(details) {
            this.shadowRoot.querySelector('.n').textContent = String(details?.name ?? '');
            const fill = (sel, arr) => {
                const el = this.shadowRoot.querySelector(sel);
                el.replaceChildren();
                for (const s of arr || []) {
                    const row = document.createElement('div');
                    row.textContent = String(s);
                    el.appendChild(row);
                }
            };
            fill('.p', details?.property);
            fill('.f', details?.function);
        },
    });

    // 4. Port Type Filter preset (enforces same-type connection via lineFilter)
    registerGraphOption('port-filter', { backgroundColor: 'transparent', gridSize: 0, showOriginPoint: true, originPointColor: 'rgba(113,113,122,0.25)' });
    registerGraphFilter('port-filter', {
        lineFilter(_nodes, _lines, line, input, output) {
            if (!input || !output) return false;
            if (line.input.node === line.output.node) return false;
            if (input.direction === output.direction) return false;
            return input.type === output.type;
        },
    });
    registerNode('port-filter', 'typed', {
        template: `<header></header><div class="body"><div class="ins"></div><div class="outs"></div></div>`,
        style: `
            :host { min-width: 150px; background: var(--ui-color-surface, #fff); border: 1px solid var(--ui-color-border, #d4d4d8); border-radius: 6px; color: var(--ui-color-text, #09090b); font-size: 11.5px; user-select: none; cursor: grab; }
            :host([selected]) { border-color: var(--ui-color-primary, #1677ff); box-shadow: 0 0 0 1px var(--ui-color-primary, #1677ff); }
            header { padding: 6px 10px; font-weight: 600; border-bottom: 1px solid var(--ui-color-border, #e4e4e7); background: var(--ui-color-surface-hover, #f4f4f5); border-radius: 5px 5px 0 0; }
            .body { display: flex; justify-content: space-between; padding: 8px 0; gap: 14px; }
            .ins, .outs { display: flex; flex-direction: column; gap: 8px; }
            .pr { display: flex; align-items: center; gap: 6px; font-family: "JetBrains Mono", ui-monospace, monospace; font-size: 10px; color: var(--ui-color-text-secondary, #71717a); }
            .outs .pr { justify-content: flex-end; }
            .lbl { padding: 0 8px; }
            v-graph-node-param { width: 9px; height: 9px; border-radius: 50%; cursor: crosshair; flex-shrink: 0; border: 1.5px solid var(--ui-color-surface, #fff); }
            v-graph-node-param[type="string"] { background: #1677ff; }
            v-graph-node-param[type="number"] { background: #059669; }
            v-graph-node-param[type="signal"] { background: #d97706; }
            v-graph-node-param[direction="input"] { transform: translateX(-50%); }
            v-graph-node-param[direction="output"] { transform: translateX(50%); }
        `,
        onInit() { this.bindDefaultMoveEvent(); },
        onUpdate(details) {
            this.shadowRoot.querySelector('header').textContent = String(details?.title ?? '');
            const mount = (sel, items, dir) => {
                const col = this.shadowRoot.querySelector(sel);
                col.replaceChildren();
                for (const p of items || []) {
                    const row = document.createElement('div');
                    row.className = 'pr';
                    const param = document.createElement('v-graph-node-param');
                    param.setAttribute('name', p.name);
                    param.setAttribute('direction', dir);
                    param.setAttribute('type', p.type);
                    param.setAttribute('role', dir === 'input' ? 'left' : 'right');
                    const lbl = document.createElement('span');
                    lbl.className = 'lbl';
                    lbl.textContent = `${p.name}:${p.type}`;
                    if (dir === 'input') row.append(param, lbl);
                    else row.append(lbl, param);
                    col.appendChild(row);
                }
            };
            mount('.ins', details?.inputs, 'input');
            mount('.outs', details?.outputs, 'output');
            this.bindDefaultParamEvent();
        },
    });
}

function buildWireframeScenario(lineType = 'orthogonal') {
    return {
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: { snapToGrid: true, snapSize: 10 },
        nodes: {
            src_01: {
                type: 'node',
                position: { x: -270, y: -115 },
                details: {
                    title: 'Source Node',
                    inputs: [],
                    outputs: [
                        { name: 'out_a', label: 'raw' },
                        { name: 'out_b', label: 'stream' },
                    ],
                },
            },
            proc_02: {
                type: 'node',
                position: { x: -55, y: -85 },
                details: {
                    title: 'Process Node',
                    meta: [
                        ['Type', 'Transform'],
                        ['Status', 'Active'],
                    ],
                    inputs: [{ name: 'data_in', label: 'data_in' }],
                    outputs: [{ name: 'data_out', label: 'data_out' }],
                },
            },
            filt_03: {
                type: 'node',
                position: { x: -55, y: 105 },
                details: {
                    title: 'Filter',
                    inputs: [{ name: 'in_stream', label: 'in' }],
                    outputs: [
                        { name: 'pass', label: 'pass' },
                        { name: 'drop', label: 'drop' },
                    ],
                },
            },
            sink_04: {
                type: 'node',
                position: { x: 185, y: 75 },
                details: {
                    title: 'Output Node',
                    inputs: [
                        { name: 'in_top', label: 'transformed' },
                        { name: 'in_bot', label: 'filtered' },
                    ],
                    outputs: [],
                },
            },
            note_01: {
                type: 'text',
                position: { x: -270, y: -154 },
                details: { text: 'Drag port to connect · Space pan · Delete remove' },
            },
        },
        lines: {
            l_1: { type: lineType, details: {}, input: { node: 'src_01', param: 'out_a' }, output: { node: 'proc_02', param: 'data_in' } },
            l_2: { type: lineType, details: {}, input: { node: 'src_01', param: 'out_b' }, output: { node: 'filt_03', param: 'in_stream' } },
            l_3: { type: lineType, details: {}, input: { node: 'proc_02', param: 'data_out' }, output: { node: 'sink_04', param: 'in_top' } },
            l_4: { type: lineType, details: {}, input: { node: 'filt_03', param: 'pass' }, output: { node: 'sink_04', param: 'in_bot' } },
        },
    };
}

function buildPortFilterScenario(lineType = 'orthogonal') {
    return {
        version: 1,
        scale: 1,
        offset: { x: 0, y: 0 },
        option: {},
        nodes: {
            pf_1: {
                type: 'typed',
                position: { x: -250, y: -90 },
                details: {
                    title: 'Emitter Node',
                    outputs: [
                        { name: 'msg', type: 'string' },
                        { name: 'val', type: 'number' },
                        { name: 'tick', type: 'signal' },
                    ],
                },
            },
            pf_2: {
                type: 'typed',
                position: { x: 100, y: -110 },
                details: {
                    title: 'Receiver A',
                    inputs: [
                        { name: 'text', type: 'string' },
                        { name: 'count', type: 'number' },
                    ],
                    outputs: [{ name: 'done', type: 'signal' }],
                },
            },
            pf_3: {
                type: 'typed',
                position: { x: 100, y: 60 },
                details: {
                    title: 'Trigger Sink',
                    inputs: [{ name: 'fire', type: 'signal' }],
                },
            },
        },
        lines: {
            pfl_1: { type: lineType, details: {}, input: { node: 'pf_1', param: 'msg' }, output: { node: 'pf_2', param: 'text' } },
            pfl_2: { type: lineType, details: {}, input: { node: 'pf_1', param: 'val' }, output: { node: 'pf_2', param: 'count' } },
            pfl_3: { type: lineType, details: {}, input: { node: 'pf_1', param: 'tick' }, output: { node: 'pf_3', param: 'fire' } },
        },
    };
}

function buildStressScenario(count, lineType = 'orthogonal') {
    const cols = Math.ceil(Math.sqrt(count));
    const nodes = {};
    const lines = {};
    for (let i = 0; i < count; i++) {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const id = `n_${i}`;
        nodes[id] = {
            type: 'node',
            position: { x: c * 220 - (cols * 110), y: r * 140 - Math.ceil(count / cols) * 70 },
            details: {
                title: `Node ${i}`,
                inputs: [{ name: 'i', label: 'in' }],
                outputs: [{ name: 'o', label: 'out' }],
            },
        };
        if (c > 0) {
            lines[`l_${i}`] = {
                type: lineType,
                details: {},
                input: { node: `n_${i - 1}`, param: 'o' },
                output: { node: id, param: 'i' },
            };
        }
    }
    return { version: 1, scale: 0.4, offset: { x: 0, y: 0 }, option: {}, nodes, lines };
}

function cloneObj(o) {
    return JSON.parse(JSON.stringify(o));
}

function ts() {
    return new Date().toTimeString().slice(0, 8);
}

const API_TABS = {
    methods: [
        ['addNode(node, id?)', 'string', 'NodeInfo', '—', 'Adds a node deterministically within the same frame'],
        ['addLine(line, id?)', 'string | undefined', 'LineInfo', '—', 'Deferred queue auto-flushes after node DOM mount'],
        ['removeNode(id)', 'NodeInfo', 'string', '—', 'Cascades removal to incident edges via adjacency map'],
        ['fitView(padding?)', 'void', 'number', '40', 'Scales and centers viewport to frame all nodes'],
        ['focusNode(id)', 'boolean', 'string', '—', 'Pans viewport center to target node geometry center'],
        ['exportGraph() / importGraph(data)', 'GraphInfo / void', 'JSON', '—', 'Deep-cloned serialization excluding preview lines'],
    ],
    options: [
        ['backgroundColor', 'string', 'CSS color', 'var(--ui-color-bg)', 'Canvas background fill'],
        ['gridSize', 'number', 'px (0 disables)', '50', 'Base grid spacing scaled with zoom'],
        ['gridColor', 'string', 'CSS color', 'var(--ui-color-grid)', 'HiDPI grid stroke color'],
        ['showOriginPoint', 'boolean', 'true | false', 'false', 'Draws crosshair at world origin (0, 0)'],
        ['snapToGrid / snapSize', 'boolean / number', 'px', 'false / 10', 'Snaps dragged node coordinates'],
        ['minScale / maxScale', 'number', 'range', '0.2 / 3.0', 'Zoom-to-cursor clamp bounds'],
    ],
    nodes: [
        ["('*', 'node')", 'Built-in', 'title, content, inputs, outputs', 'Wireframe', 'Zero-skin 3-part card with dynamic ports'],
        ["('*', 'text')", 'Built-in', 'text / label', 'Annotation', 'Borderless text annotation node'],
        ["('*', 'unknown')", 'Fallback', '—', 'Diagnostic', 'Safe fallback for unregistered node.type'],
        ['<v-graph-node-param>', 'Element', 'name, direction, type, role', 'Anchor', 'Connection port handle inside node Shadow DOM'],
    ],
    events: [
        ['node-added / node-removed', 'CustomEvent', '{ id, node }', '—', 'Node lifecycle notifications'],
        ['node-position-changed', 'CustomEvent', '{ moveList }', '—', 'Emitted on node drag pointerup'],
        ['node-connected', 'CustomEvent', '{ line }', '—', 'Dual-mode Drag/Click-to-Connect completion'],
        ['selection-changed', 'CustomEvent', '{ nodes, lines }', '—', 'Unified selection summary on <v-graph> host'],
        ['delete-requested', 'Cancelable', '{ nodes, lines }', '—', 'Delete/Backspace intent (auto-delete when attr set)'],
    ],
};

export function renderGraphStudio(container, { openJsonModal }) {
    ensureGraphPresets();

    let scenario = 'wireframe';
    let defaultLine = 'orthogonal';
    let snapGrid = true;
    let autoDelete = true;
    let stressCount = 100;
    let activeNodeId = 'proc_02';
    let seq = 10;
    let apiTab = 'methods';

    container.innerHTML = `
<div class="studio-page">
    <div class="page-header">
        <div class="page-title-row">
            <div class="page-title-left">
                <h1 class="page-title">Graph</h1>
                <span class="tag-chip">&lt;v-graph&gt;</span>
            </div>
            <div class="meta-badges">
                <span class="badge badge-focus-roving">Composite-Roving-Focus</span>
                <span class="badge">Engine</span>
                <span class="badge badge-mono">@itharbors/ui-graph</span>
            </div>
        </div>
    </div>

    <div class="studio-tabs" id="g-scen-tabs">
        <button class="scen-tab active" data-scen="wireframe" type="button"><span class="scen-dot"></span>Wireframe Nodes</button>
        <button class="scen-tab" data-scen="flow" type="button"><span class="scen-dot"></span>Flow Chart</button>
        <button class="scen-tab" data-scen="class" type="button"><span class="scen-dot"></span>UML Class Diagram</button>
        <button class="scen-tab" data-scen="filter" type="button"><span class="scen-dot"></span>Port Type Filter</button>
        <button class="scen-tab" data-scen="stress" type="button"><span class="scen-dot"></span>1,000-Node Stress Test</button>
    </div>

    <div class="studio-frame">
        <div class="studio-toolbar">
            <v-button id="g-add-node" size="sm"><span slot="prefix">+</span>Node</v-button>
            <v-button id="g-add-text" size="sm"><span slot="prefix">+</span>Text</v-button>
            <span class="tb-sep"></span>
            <label class="tb-label">Line:
                <v-select id="g-line-type" style="width:108px;min-width:96px;"></v-select>
            </label>
            <v-checkbox id="g-snap" checked>Snap Grid</v-checkbox>
            <v-checkbox id="g-autodel" checked>Auto Delete</v-checkbox>
            <span id="g-stress-bar" hidden style="display:inline-flex;align-items:center;gap:4px;">
                <span class="tb-sep"></span>
                <button class="seg-btn active" data-cnt="100" type="button">100</button>
                <button class="seg-btn" data-cnt="500" type="button">500</button>
                <button class="seg-btn" data-cnt="1000" type="button">1,000</button>
            </span>
            <span class="tb-spacer"></span>
            <v-button id="g-fit" size="sm">Fit View</v-button>
            <v-button id="g-json" size="sm">&lt;/&gt; JSON</v-button>
        </div>

        <div class="studio-body">
            <div class="studio-canvas-wrap">
                <v-graph id="studio-graph" type="wireframe-studio" auto-delete></v-graph>
                <span id="g-kpi" class="canvas-kpi-pill">5 nodes · 4 lines</span>
            </div>
            <aside class="studio-right">
                <div class="inspector-pane">
                    <h3 class="pane-title"><span>Selected Node Inspector</span><span id="g-insp-id" class="mono-muted">proc_02</span></h3>
                    <div class="insp-field">
                        <span class="insp-label">Title</span>
                        <v-input id="g-insp-title" placeholder="Node title..."></v-input>
                    </div>
                    <div class="insp-row-2">
                        <div class="insp-field">
                            <span class="insp-label">Position X</span>
                            <v-number id="g-insp-x" step="10" controls="false"></v-number>
                        </div>
                        <div class="insp-field">
                            <span class="insp-label">Position Y</span>
                            <v-number id="g-insp-y" step="10" controls="false"></v-number>
                        </div>
                    </div>
                    <div class="insp-field">
                        <span class="insp-label">Ports</span>
                        <div id="g-insp-ports" class="port-list"></div>
                        <div class="port-add-row">
                            <v-button id="g-add-in" size="sm">+ Input</v-button>
                            <v-button id="g-add-out" size="sm">+ Output</v-button>
                        </div>
                    </div>
                </div>
                <div class="console-pane">
                    <h3 class="pane-title"><span>Live Event Console</span><button id="g-log-clear" class="console-clear-btn" type="button">Clear</button></h3>
                    <div id="g-log-list" class="console-list"></div>
                </div>
            </aside>
        </div>
    </div>

    <div class="api-section">
        <div class="api-tabs" id="g-api-tabs">
            <button class="u-tab active" data-at="methods" type="button">Methods &amp; API</button>
            <button class="u-tab" data-at="options" type="button">GraphOption</button>
            <button class="u-tab" data-at="nodes" type="button">Built-in Node Types</button>
            <button class="u-tab" data-at="events" type="button">Events</button>
        </div>
        <div class="api-table-wrap">
            <table class="bp-table">
                <thead><tr><th>Name</th><th>Type</th><th>Signature / Values</th><th>Default</th><th>Description</th></tr></thead>
                <tbody id="g-api-body"></tbody>
            </table>
        </div>
    </div>
</div>`;

    const $graph = container.querySelector('#studio-graph');
    const $lineSel = container.querySelector('#g-line-type');
    const $snapCb = container.querySelector('#g-snap');
    const $autoDelCb = container.querySelector('#g-autodel');
    const $stressBar = container.querySelector('#g-stress-bar');
    const $kpi = container.querySelector('#g-kpi');
    const $inspId = container.querySelector('#g-insp-id');
    const $inspTitle = container.querySelector('#g-insp-title');
    const $inspX = container.querySelector('#g-insp-x');
    const $inspY = container.querySelector('#g-insp-y');
    const $inspPorts = container.querySelector('#g-insp-ports');
    const $logList = container.querySelector('#g-log-list');

    $lineSel.setOptions([
        { value: 'orthogonal', label: 'Orthogonal' },
        { value: 'curve', label: 'Curve' },
        { value: 'straight', label: 'Straight' },
    ]);
    $lineSel.value = defaultLine;

    const pushLog = (ev, msg) => {
        const div = document.createElement('div');
        div.className = 'console-line';
        div.innerHTML = `<span class="console-ts">${ts()}</span><span class="console-ev">${ev}</span> | ${msg}`;
        $logList.prepend(div);
        while ($logList.children.length > 40) $logList.lastChild.remove();
    };
    container.querySelector('#g-log-clear').addEventListener('click', () => ($logList.textContent = ''));

    const updateKpi = (extra) => {
        const snap = $graph.exportGraph();
        const nc = Object.keys(snap.nodes).length;
        const lc = Object.keys(snap.lines).length;
        $kpi.textContent = `${nc} nodes · ${lc} lines${extra ? ' · ' + extra : ''}`;
    };

    const syncInspector = (id) => {
        const node = id ? $graph.getNode(id) : null;
        if (!node) {
            $inspId.textContent = 'none';
            $inspTitle.value = '';
            $inspX.value = null;
            $inspY.value = null;
            $inspPorts.innerHTML = `<span class="mono-muted">Select a node to inspect</span>`;
            return;
        }
        activeNodeId = id;
        $inspId.textContent = id;
        $inspTitle.value = node.type === 'text' ? String(node.details?.text ?? '') : String(node.details?.title ?? node.details?.label ?? node.details?.name ?? '');
        $inspX.value = Math.round(node.position?.x ?? 0);
        $inspY.value = Math.round(node.position?.y ?? 0);
        $inspPorts.replaceChildren();
        const ins = node.details?.inputs || [];
        const outs = node.details?.outputs || [];
        for (const p of ins) {
            const chip = document.createElement('div');
            chip.className = 'port-chip';
            chip.textContent = `Input: ${typeof p === 'string' ? p : p.name} (${p.type || 'any'})`;
            $inspPorts.appendChild(chip);
        }
        for (const p of outs) {
            const chip = document.createElement('div');
            chip.className = 'port-chip';
            chip.textContent = `Output: ${typeof p === 'string' ? p : p.name} (${p.type || 'stream'})`;
            $inspPorts.appendChild(chip);
        }
        if (!ins.length && !outs.length) {
            $inspPorts.innerHTML = `<span class="mono-muted">No ports on this node</span>`;
        }
    };

    const loadScenario = (next) => {
        scenario = next;
        container.querySelectorAll('[data-scen]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-scen') === next));
        $stressBar.hidden = next !== 'stress';
        $stressBar.style.display = next === 'stress' ? 'inline-flex' : 'none';

        const t0 = performance.now();
        if (next === 'wireframe') {
            $graph.setAttribute('type', 'wireframe-studio');
            $graph.importGraph(buildWireframeScenario(defaultLine));
            activeNodeId = 'proc_02';
        } else if (next === 'flow') {
            $graph.setAttribute('type', 'flow-chart');
            $graph.importGraph(cloneObj({ version: 1, option: {}, ...flowSampleData }));
            activeNodeId = Object.keys(flowSampleData.nodes)[0];
        } else if (next === 'class') {
            $graph.setAttribute('type', 'class-diagram');
            const copy = cloneObj({ version: 1, option: {}, ...classSampleData });
            copy.option = {};
            $graph.importGraph(copy);
            activeNodeId = Object.keys(classSampleData.nodes)[0];
        } else if (next === 'filter') {
            $graph.setAttribute('type', 'port-filter');
            $graph.importGraph(buildPortFilterScenario(defaultLine));
            activeNodeId = 'pf_1';
        } else if (next === 'stress') {
            $graph.setAttribute('type', 'wireframe-studio');
            $graph.importGraph(buildStressScenario(stressCount, defaultLine));
            activeNodeId = 'n_0';
        }
        const elapsed = (performance.now() - t0).toFixed(1);
        updateKpi(next === 'stress' ? `${elapsed}ms` : '');
        pushLog('scenario-loaded', `${next} (${elapsed}ms)`);
        requestAnimationFrame(() =>
            requestAnimationFrame(() => {
                $graph.fitView(next === 'stress' ? 24 : 30);
                syncInspector(activeNodeId);
            }),
        );
    };

    // Toolbar actions
    container.querySelectorAll('[data-scen]').forEach((b) => b.addEventListener('click', () => loadScenario(b.getAttribute('data-scen'))));
    $stressBar.querySelectorAll('[data-cnt]').forEach((b) => {
        b.addEventListener('click', () => {
            stressCount = Number(b.getAttribute('data-cnt'));
            $stressBar.querySelectorAll('[data-cnt]').forEach((x) => x.classList.toggle('active', x === b));
            loadScenario('stress');
        });
    });

    container.querySelector('#g-add-node').addEventListener('click', () => {
        const id = `node_${seq++}`;
        const n = seq - 10;
        const pos = { x: 185 + (n % 3) * 28, y: -110 + (n % 3) * 24 };
        let nodeDef;
        if (scenario === 'class') {
            nodeDef = {
                type: 'class-node',
                position: pos,
                details: { name: `Class${n}`, property: ['+ id: string'], function: ['+ run(): void'] },
            };
        } else if (scenario === 'filter') {
            nodeDef = {
                type: 'typed',
                position: pos,
                details: {
                    title: `Typed #${n}`,
                    inputs: [{ name: 'in', type: 'string' }],
                    outputs: [{ name: 'out', type: 'number' }],
                },
            };
        } else {
            nodeDef = {
                type: 'node',
                position: pos,
                details: {
                    title: `Node #${n}`,
                    label: `Node #${n}`,
                    inputs: [{ name: 'in', label: 'in' }],
                    outputs: [{ name: 'out', label: 'out' }],
                },
            };
        }
        $graph.addNode(nodeDef, id);
        updateKpi();
        syncInspector(id);
        pushLog('node-added', id);
    });

    container.querySelector('#g-add-text').addEventListener('click', () => {
        const id = `text_${seq++}`;
        $graph.addNode(
            { type: 'text', position: { x: -20 + (seq % 4) * 24, y: 120 }, details: { text: `Annotation #${seq - 10}` } },
            id,
        );
        updateKpi();
        syncInspector(id);
        pushLog('node-added', `${id} (text)`);
    });

    $lineSel.addEventListener('change', (e) => {
        defaultLine = e.detail.value || 'orthogonal';
        if (scenario === 'wireframe' || scenario === 'filter' || scenario === 'stress') {
            const snap = $graph.exportGraph();
            for (const id of Object.keys(snap.lines)) snap.lines[id].type = defaultLine;
            $graph.importGraph(snap);
            pushLog('line-type', defaultLine);
        }
    });

    $snapCb.addEventListener('change', (e) => {
        snapGrid = e.detail.checked;
        registerGraphOption('wireframe-studio', {
            backgroundColor: 'transparent',
            gridSize: 0,
            showOriginPoint: true,
            originPointColor: 'rgba(113,113,122,0.35)',
            snapToGrid: snapGrid,
            snapSize: 10,
        });
        pushLog('snap-grid', String(snapGrid));
    });

    $autoDelCb.addEventListener('change', (e) => {
        autoDelete = e.detail.checked;
        $graph.toggleAttribute('auto-delete', autoDelete);
        pushLog('auto-delete', String(autoDelete));
    });

    container.querySelector('#g-fit').addEventListener('click', () => $graph.fitView(48));
    container.querySelector('#g-json').addEventListener('click', () => {
        openJsonModal($graph.exportGraph(), (parsed) => {
            $graph.importGraph(parsed);
            updateKpi();
            pushLog('graph-imported', `${Object.keys(parsed.nodes || {}).length} nodes`);
        });
    });

    // Inspector live mutations
    const patchActive = (fn) => {
        const snap = $graph.exportGraph();
        const node = snap.nodes[activeNodeId];
        if (!node) return;
        node.details = node.details || {};
        node.position = node.position || { x: 0, y: 0 };
        fn(node);
        $graph.importGraph(snap);
        updateKpi();
        syncInspector(activeNodeId);
    };
    $inspTitle.addEventListener('input', (e) => patchActive((n) => {
        if (n.type === 'text') n.details.text = e.detail.value;
        else { n.details.title = e.detail.value; n.details.label = e.detail.value; }
    }));
    $inspX.addEventListener('input', (e) => e.detail.value !== null && patchActive((n) => { n.position.x = e.detail.value; }));
    $inspY.addEventListener('input', (e) => e.detail.value !== null && patchActive((n) => { n.position.y = e.detail.value; }));
    container.querySelector('#g-add-in').addEventListener('click', () => patchActive((n) => {
        n.details.inputs = n.details.inputs || [];
        const p = `in_${n.details.inputs.length + 1}`;
        n.details.inputs.push({ name: p, label: p });
    }));
    container.querySelector('#g-add-out').addEventListener('click', () => patchActive((n) => {
        n.details.outputs = n.details.outputs || [];
        const p = `out_${n.details.outputs.length + 1}`;
        n.details.outputs.push({ name: p, label: p });
    }));

    // Graph domain events
    $graph.addEventListener('selection-changed', (e) => {
        const first = e.detail?.nodes?.[0]?.id || null;
        if (first) syncInspector(first);
        pushLog('selection-changed', first || 'none');
    });
    $graph.addEventListener('node-position-changed', (e) => {
        const m = e.detail?.moveList?.[0];
        if (m) {
            if (m.id === activeNodeId) syncInspector(m.id);
            pushLog('node-position-changed', `${m.id} (${Math.round(m.target.x)}, ${Math.round(m.target.y)})`);
        }
    });
    $graph.addEventListener('node-connected', (e) => {
        const l = e.detail.line;
        if (scenario === 'wireframe' || scenario === 'filter' || scenario === 'stress') l.type = defaultLine;
        const added = $graph.addLine(l);
        if (added) {
            pushLog('node-connected', `${l.input.node} → ${l.output.node}`);
        } else {
            pushLog('line-filtered', `blocked ${l.input.node} → ${l.output.node}`);
        }
        updateKpi();
    });
    $graph.addEventListener('delete-requested', (e) => {
        pushLog('delete-requested', `${e.detail.nodes.length} nodes, ${e.detail.lines.length} lines`);
    });

    // API table tabs
    const $apiBody = container.querySelector('#g-api-body');
    const renderApi = () => {
        $apiBody.innerHTML = API_TABS[apiTab]
            .map(([n, t, v, d, desc]) => `<tr><td class="col-name">${n}</td><td class="col-mono">${t}</td><td class="col-mono">${v}</td><td class="col-mono">${d}</td><td>${desc}</td></tr>`)
            .join('');
    };
    container.querySelectorAll('#g-api-tabs .u-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
            apiTab = btn.getAttribute('data-at');
            container.querySelectorAll('#g-api-tabs .u-tab').forEach((x) => x.classList.toggle('active', x === btn));
            renderApi();
        });
    });
    renderApi();

    // Wait a tick for custom element upgrade before importing initial graph
    requestAnimationFrame(() => loadScenario('wireframe'));
}
