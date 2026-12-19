'use strict';

import type { LineInfo, NodeInfo, GraphOption, PathParamRole } from './interface';
import type { ParamConnectData } from './element/graph/data';
import type { GraphNodeElement } from './element/graph-node';
import { EventEmitter } from './event';

export const eventEmitter = new EventEmitter();

export interface NodeTypeOption {
    template: string;
    style: string;
    onInit(this: GraphNodeElement, ...args: any[]): void;
    onUpdate(this: GraphNodeElement, ...args: any[]): void;
}

export interface LineTypeOption {
    template: string;
    style: string;
    updateSVGPath(
        $path: SVGGElement,
        scale: number,
        data: ParamConnectData,
        line: LineInfo,
        lines: { [key: string]: LineInfo | undefined },
    ): void;
}

export interface ParamInfo {
    direction: string | null;
    type: string | null;
    name: string | null;
    role: string | null;
}

export interface GraphFliter {
    lineFilter?(
        nodes: { [key: string]: NodeInfo | undefined },
        lines: { [key: string]: LineInfo | undefined },
        line: LineInfo,
        input?: ParamInfo,
        output?: ParamInfo,
    ): boolean;
}
export type GraphFilter = GraphFliter;

interface GraphRegistryEntry {
    nodeMap: Map<string, NodeTypeOption>;
    lineMap: Map<string, LineTypeOption>;
    graphFilter: GraphFliter;
    option: GraphOption;
}

const graphTypeMap: Map<string, GraphRegistryEntry> = new Map();

function generateDefaultGraph(): GraphRegistryEntry {
    return {
        nodeMap: new Map(),
        lineMap: new Map(),
        graphFilter: {},
        option: {},
    };
}

export function registerGraphOption(graphType: string, option: GraphOption): void {
    if (!graphTypeMap.has(graphType)) {
        graphTypeMap.set(graphType, generateDefaultGraph());
    }
    const graphInfo = graphTypeMap.get(graphType)!;
    graphInfo.option = option;

    eventEmitter.emit('graph-registered', graphType, option);
}

/**
 * 查询图配置：graphType -> '*' -> {}
 */
export function queryGraphOption(graphType: string): GraphOption {
    const wildcardOpt = graphTypeMap.get('*')?.option;
    const specificOpt = graphTypeMap.get(graphType)?.option;
    if (specificOpt && wildcardOpt && graphType !== '*') {
        return { ...wildcardOpt, ...specificOpt };
    }
    if (specificOpt) {
        return specificOpt;
    }
    if (wildcardOpt) {
        return wildcardOpt;
    }
    return {};
}

// ---- Node Registry ----

export function registerNode(graphType: string, nodeType: string, option: NodeTypeOption): void {
    if (!graphTypeMap.has(graphType)) {
        graphTypeMap.set(graphType, generateDefaultGraph());
    }
    const graphInfo = graphTypeMap.get(graphType)!;
    graphInfo.nodeMap.set(nodeType, option);

    eventEmitter.emit('node-registered', graphType, nodeType, option);
}

/**
 * 查询节点渲染器：(graphType, nodeType) -> ('*', nodeType) -> ('*', '*')
 */
export function queryNode(graphType: string, nodeType: string): NodeTypeOption {
    const defaultGraphInfo = graphTypeMap.get('*')!;
    const graphInfo = graphTypeMap.get(graphType);
    if (!graphInfo) {
        return defaultGraphInfo.nodeMap.get(nodeType) || defaultGraphInfo.nodeMap.get('*')!;
    }
    const nodeTypeOption = graphInfo.nodeMap.get(nodeType);
    if (!nodeTypeOption) {
        return defaultGraphInfo.nodeMap.get(nodeType) || defaultGraphInfo.nodeMap.get('*')!;
    }
    return nodeTypeOption;
}

// 1. 内置通用卡片骨架节点 ('*', 'node') —— 零强皮肤绑定，采用 --ui-* 线框令牌并暴露 part="base|header|body|ports"
registerNode('*', 'node', {
    template: /*html*/`
        <div class="base" part="base">
            <header class="header" part="header"></header>
            <div class="body" part="body"></div>
            <div class="ports" part="ports">
                <div class="col inputs"></div>
                <div class="col outputs"></div>
            </div>
        </div>
    `,
    style: /*css*/`
        :host {
            display: block;
            min-width: 120px;
            background: var(--ui-color-surface, #ffffff);
            color: var(--ui-color-text, #262626);
            border: 1px solid var(--ui-color-border, #d9d9d9);
            border-radius: var(--ui-radius, 4px);
            font-size: var(--ui-font-size, 12px);
            box-sizing: border-box;
            user-select: none;
            cursor: grab;
        }
        :host([selected]) {
            border-color: var(--ui-color-primary, #1677ff);
            outline: 1px solid var(--ui-color-primary, #1677ff);
        }
        [hidden] {
            display: none !important;
        }
        .header {
            padding: 6px 10px;
            font-weight: 600;
            border-bottom: 1px solid var(--ui-color-border, #d9d9d9);
        }
        .body {
            padding: 6px 10px;
            color: var(--ui-color-text-secondary, #8c8c8c);
            white-space: pre-wrap;
        }
        .ports {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            padding: 6px 0;
        }
        .col {
            display: flex;
            flex-direction: column;
            gap: 4px;
        }
        .port-row {
            display: flex;
            align-items: center;
            gap: 6px;
            line-height: 18px;
        }
        .col.outputs .port-row {
            justify-content: flex-end;
        }
        .port-label {
            padding: 0 6px;
        }
        v-graph-node-param {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: var(--ui-color-surface, #ffffff);
            border: 1.5px solid var(--ui-color-text-secondary, #8c8c8c);
            box-sizing: border-box;
            cursor: crosshair;
            flex-shrink: 0;
        }
        v-graph-node-param:hover {
            border-color: var(--ui-color-primary, #1677ff);
            background: var(--ui-color-primary, #1677ff);
        }
        v-graph-node-param[direction="input"] {
            transform: translateX(-50%);
        }
        v-graph-node-param[direction="output"] {
            transform: translateX(50%);
        }
    `,
    onInit() {
        this.bindDefaultMoveEvent();
    },
    onUpdate(details) {
        const root = this.shadowRoot!;
        const $header = root.querySelector('.header') as HTMLElement;
        const $body = root.querySelector('.body') as HTMLElement;
        const $ports = root.querySelector('.ports') as HTMLElement;
        const $inCol = root.querySelector('.inputs') as HTMLElement;
        const $outCol = root.querySelector('.outputs') as HTMLElement;

        const title = details?.title ?? details?.label ?? '';
        if (title) {
            $header.removeAttribute('hidden');
            $header.textContent = String(title);
        } else {
            $header.setAttribute('hidden', '');
            $header.textContent = '';
        }

        const content = details?.content ?? '';
        if (content) {
            $body.removeAttribute('hidden');
            $body.textContent = String(content);
        } else {
            $body.setAttribute('hidden', '');
            $body.textContent = '';
        }

        const inputs = Array.isArray(details?.inputs) ? details.inputs : [];
        const outputs = Array.isArray(details?.outputs) ? details.outputs : [];

        const renderPortCol = (
            $col: HTMLElement,
            list: Array<string | { name: string; label?: string; type?: string; role?: string }>,
            dir: 'input' | 'output',
        ) => {
            if (typeof $col.replaceChildren === 'function') {
                $col.replaceChildren();
            } else {
                $col.textContent = '';
            }
            for (const rawItem of list) {
                const item = typeof rawItem === 'string' ? { name: rawItem } : rawItem;
                if (!item || !item.name) continue;
                const row = document.createElement('div');
                row.className = 'port-row';

                const param = document.createElement('v-graph-node-param');
                param.setAttribute('name', String(item.name));
                param.setAttribute('direction', dir);
                param.setAttribute('role', item.role || (dir === 'input' ? 'left' : 'right'));
                if (item.type) {
                    param.setAttribute('type', String(item.type));
                }

                const label = document.createElement('span');
                label.className = 'port-label';
                label.textContent = String(item.label ?? item.name);

                if (dir === 'input') {
                    row.appendChild(param);
                    row.appendChild(label);
                } else {
                    row.appendChild(label);
                    row.appendChild(param);
                }
                $col.appendChild(row);
            }
        };

        renderPortCol($inCol, inputs, 'input');
        renderPortCol($outCol, outputs, 'output');

        if (inputs.length === 0 && outputs.length === 0) {
            $ports.setAttribute('hidden', '');
            if (!content) {
                $header.style.borderBottom = 'none';
            } else {
                $header.style.borderBottom = '';
            }
        } else {
            $ports.removeAttribute('hidden');
            $header.style.borderBottom = '';
            this.bindDefaultParamEvent();
        }
    },
});

// 2. 内置通用文本/批注骨架节点 ('*', 'text') —— 透明无框轻量排版节点，暴露 part="base|text"
registerNode('*', 'text', {
    template: /*html*/`<div class="base" part="base"><span class="text" part="text"></span></div>`,
    style: /*css*/`
        :host {
            display: block;
            background: transparent;
            color: var(--ui-color-text, #262626);
            font-size: var(--ui-font-size, 12px);
            line-height: 1.5;
            user-select: none;
            cursor: grab;
        }
        .base {
            padding: 4px 6px;
            border: 1px dashed transparent;
            border-radius: var(--ui-radius, 4px);
        }
        :host(:hover) .base {
            border-color: var(--ui-color-border, #d9d9d9);
        }
        :host([selected]) .base {
            border-color: var(--ui-color-primary, #1677ff);
        }
        .text {
            white-space: pre-wrap;
        }
    `,
    onInit() {
        this.bindDefaultMoveEvent();
    },
    onUpdate(details) {
        const $text = this.shadowRoot!.querySelector('.text');
        if ($text) {
            $text.textContent = String(details?.text ?? details?.label ?? '');
        }
    },
});

// 3. 未知节点安全兜底 ('*', 'unknown')
registerNode('*', 'unknown', {
    template: /*html*/`<div part="base">Unknown</div>`,
    style: /*css*/`div { background: var(--ui-color-surface, #77777733); color: var(--ui-color-text-secondary, #8c8c8c); border: 1px dashed var(--ui-color-border, #d9d9d9); padding: 6px 12px; border-radius: var(--ui-radius, 4px); font-size: var(--ui-font-size, 12px); }`,
    onInit() {
        this.bindDefaultMoveEvent();
    },
    onUpdate() {},
});
registerNode('*', '*', queryNode('*', 'unknown'));

// ---- Line Registry & Built-in Connectors ----

export function registerLine(graphType: string, lineType: string, option: LineTypeOption): void {
    if (!graphTypeMap.has(graphType)) {
        graphTypeMap.set(graphType, generateDefaultGraph());
    }
    const graphInfo = graphTypeMap.get(graphType)!;
    graphInfo.lineMap.set(lineType, option);

    eventEmitter.emit('line-registered', graphType, lineType, option);
}

/**
 * 查询连线渲染器：(graphType, lineType) -> ('*', lineType) -> ('*', '*')
 */
export function queryLine(graphType: string, lineType: string): LineTypeOption {
    const defaultGraphInfo = graphTypeMap.get('*')!;
    const graphInfo = graphTypeMap.get(graphType);
    if (!graphInfo) {
        return defaultGraphInfo.lineMap.get(lineType) || defaultGraphInfo.lineMap.get('*')!;
    }
    const lineTypeOption = graphInfo.lineMap.get(lineType);
    if (!lineTypeOption) {
        return defaultGraphInfo.lineMap.get(lineType) || defaultGraphInfo.lineMap.get('*')!;
    }
    return lineTypeOption;
}

function getAngle(x1: number, y1: number, x2: number, y2: number): number {
    const deltaX = x2 - x1;
    const deltaY = y2 - y1;
    return (Math.atan2(deltaY, deltaX) * 180) / Math.PI;
}

// 1. 内置直线（含自环圆弧与箭头 + 10px 透明点击热区）
registerLine('*', 'straight', {
    template: /*svg*/`
<path class="stroke" d=""></path>
<path class="background" d=""></path>
<polygon points=""></polygon>
    `,
    style: /*css*/`
g[type="straight"] > path.stroke, g[type="straight"] > polygon {
    fill: none;
    stroke: var(--ui-color-text-secondary, #8c8c8c);
    stroke-width: 2px;
    transition: stroke 0.2s, fill 0.2s;
}
g[type="straight"] > path.background {
    fill: none;
    stroke: transparent;
    stroke-width: 10px;
    cursor: pointer;
}
g[type="straight"] > polygon {
    fill: var(--ui-color-text-secondary, #8c8c8c);
}
g[type="straight"]:hover > path.stroke,
g[type="straight"][selected] > path.stroke,
g[type="straight"]:hover > polygon,
g[type="straight"][selected] > polygon {
    stroke: var(--ui-color-primary, #1677ff);
}
g[type="straight"]:hover > polygon,
g[type="straight"][selected] > polygon {
    fill: var(--ui-color-primary, #1677ff);
}
    `,
    updateSVGPath($g, scale, data) {
        const $paths = $g.querySelectorAll('path');
        const $stroke = $paths[0];
        const $bg = $paths[1];
        const $polygon = $g.querySelector('polygon')!;

        if (data.nodeA && data.nodeA === data.nodeB) {
            const rect = data.getNodeABoundingClientRect();
            const safeScale = scale > 0 ? scale : 1;
            const position = {
                x: data.x1 + rect.width / safeScale / 2,
                y: data.y1 - rect.height / safeScale / 2,
            };
            const dStr = `M${position.x - 20},${position.y} A20,20 1 1 1 ${position.x},${position.y + 20}`;
            $stroke?.setAttribute('d', dStr);
            $bg?.setAttribute('d', dStr);

            const c1x = position.x - 4;
            const c1y = position.y - 20;
            $polygon.setAttribute('points', `${c1x},${c1y} ${c1x + 6},${c1y - 7} ${c1x - 6},${c1y - 7}`);
            $polygon.setAttribute('style', `transform-origin: ${c1x}px ${c1y}px; transform: rotate(90deg)`);
            return;
        }

        data.transform(
            !data.line.input.param ? 'shortest' : 'normal',
            !data.line.output.param ? 'shortest' : 'normal',
        );
        const ct1x = (data.x2 - data.x1) / 2;
        const ct1y = (data.y2 - data.y1) / 2;
        const angle = getAngle(data.x1, data.y1, data.x2, data.y2);
        const c1x = data.x2 - ct1x;
        const c1y = data.y2 - ct1y;

        const dStr = `M${data.x1},${data.y1} L${data.x2},${data.y2}`;
        $stroke?.setAttribute('d', dStr);
        $bg?.setAttribute('d', dStr);

        $polygon.setAttribute('points', `${c1x},${c1y} ${c1x + 6},${c1y - 7} ${c1x - 6},${c1y - 7}`);
        $polygon.setAttribute('style', `transform-origin: ${c1x}px ${c1y}px; transform: rotate(${angle - 90}deg)`);
    },
});

// 2. 内置三次贝塞尔曲线（带 10px 透明点击热区）
registerLine('*', 'curve', {
    template: /*svg*/`
<path class="stroke" d=""></path>
<path class="background" d=""></path>
    `,
    style: /*css*/`
@keyframes strokeMove {
    from {
        stroke-dashoffset: 360;
    }
    to {
        stroke-dashoffset: 0;
    }
}
g[type="curve"] > path.stroke {
    fill: none;
    stroke: var(--ui-color-text-secondary, #8c8c8c);
    stroke-width: 2px;
    stroke-dasharray: 20, 5, 5, 5, 5, 5;
    animation: strokeMove 30s linear infinite;
    transition: stroke 0.2s, fill 0.2s;
}
g[type="curve"] > path.background {
    fill: none;
    stroke: transparent;
    stroke-width: 10px;
    cursor: pointer;
}
g[type="curve"][selected] > path.stroke,
g[type="curve"]:hover > path.stroke {
    stroke: var(--ui-color-primary, #1677ff);
}
    `,
    updateSVGPath($g, _scale, data) {
        data.transform(
            !data.line.input.param ? 'shortest' : 'normal',
            !data.line.output.param ? 'shortest' : 'normal',
        );
        let cpx1 = 0;
        let cpy1 = 0;
        let cpx2 = 0;
        let cpy2 = 0;

        if (data.d1 === 1) {
            cpx1 = data.x1;
            cpy1 = (data.y1 + data.y2) / 2;
        } else {
            cpx1 = (data.x1 + data.x2) / 2;
            cpy1 = data.y1;
        }
        if (data.d2 === 1) {
            cpx2 = data.x2;
            cpy2 = (data.y1 + data.y2) / 2;
        } else {
            cpx2 = (data.x1 + data.x2) / 2;
            cpy2 = data.y2;
        }

        const cm = 100;
        switch (data.r1) {
            case 'left':
                if (cpx1 - data.x1 > -cm) cpx1 = data.x1 - cm;
                cpy1 = data.y1;
                break;
            case 'right':
                if (cpx1 - data.x1 < cm) cpx1 = data.x1 + cm;
                cpy1 = data.y1;
                break;
            case 'down':
                if (cpy1 - data.y1 < cm) cpy1 = data.y1 + cm;
                cpx1 = data.x1;
                break;
            case 'up':
                if (cpy1 - data.y1 > -cm) cpy1 = data.y1 - cm;
                cpx1 = data.x1;
                break;
        }
        switch (data.r2) {
            case 'left':
                if (cpx2 - data.x2 > -cm) cpx2 = data.x2 - cm;
                cpy2 = data.y2;
                break;
            case 'right':
                if (cpx2 - data.x2 < cm) cpx2 = data.x2 + cm;
                cpy2 = data.y2;
                break;
            case 'down':
                if (cpy2 - data.y2 < cm) cpy2 = data.y2 + cm;
                cpx2 = data.x2;
                break;
            case 'up':
                if (cpy2 - data.y2 > -cm) cpy2 = data.y2 - cm;
                cpx2 = data.x2;
                break;
        }

        const dStr = `M${data.x1},${data.y1} C${cpx1},${cpy1} ${cpx2},${cpy2} ${data.x2},${data.y2}`;
        const $pathList = $g.querySelectorAll('path');
        $pathList[0]?.setAttribute('d', dStr);
        $pathList[1]?.setAttribute('d', dStr);
    },
});

type CardinalDir = 'left' | 'right' | 'up' | 'down';

function resolveEndpointDirection(
    role: PathParamRole,
    axis: 0 | 1,
    fromX: number,
    fromY: number,
    towardX: number,
    towardY: number,
): CardinalDir {
    if (role !== 'all') {
        return role;
    }
    if (axis === 0) {
        return towardX >= fromX ? 'right' : 'left';
    }
    return towardY >= fromY ? 'down' : 'up';
}

function stepDir(x: number, y: number, dir: CardinalDir, dist: number): { x: number; y: number } {
    switch (dir) {
        case 'left':
            return { x: x - dist, y };
        case 'right':
            return { x: x + dist, y };
        case 'up':
            return { x, y: y - dist };
        case 'down':
            return { x, y: y + dist };
    }
}

/**
 * 计算正交曼哈顿折点序列
 */
export function computeOrthogonalWaypoints(
    data: Pick<ParamConnectData, 'x1' | 'y1' | 'x2' | 'y2' | 'r1' | 'r2' | 'd1' | 'd2'>,
    margin: number = 24,
): Array<{ x: number; y: number }> {
    const start = { x: data.x1, y: data.y1 };
    const end = { x: data.x2, y: data.y2 };

    const dir1 = resolveEndpointDirection(data.r1, data.d1, start.x, start.y, end.x, end.y);
    const dir2 = resolveEndpointDirection(data.r2, data.d2, end.x, end.y, start.x, start.y);

    const p1 = stepDir(start.x, start.y, dir1, margin);
    const p2 = stepDir(end.x, end.y, dir2, margin);

    const h1 = dir1 === 'left' || dir1 === 'right';
    const h2 = dir2 === 'left' || dir2 === 'right';

    const raw: Array<{ x: number; y: number }> = [start];

    if (h1 && h2) {
        const directMidOk =
            (dir1 === 'right' && dir2 === 'left' && end.x >= p1.x + margin) ||
            (dir1 === 'left' && dir2 === 'right' && end.x <= p1.x - margin);
        if (directMidOk) {
            const mx = (start.x + end.x) / 2;
            raw.push({ x: mx, y: start.y }, { x: mx, y: end.y });
        } else {
            const my = (p1.y + p2.y) / 2;
            raw.push(p1, { x: p1.x, y: my }, { x: p2.x, y: my }, p2);
        }
    } else if (!h1 && !h2) {
        const directMidOk =
            (dir1 === 'down' && dir2 === 'up' && end.y >= p1.y + margin) ||
            (dir1 === 'up' && dir2 === 'down' && end.y <= p1.y - margin);
        if (directMidOk) {
            const my = (start.y + end.y) / 2;
            raw.push({ x: start.x, y: my }, { x: end.x, y: my });
        } else {
            const mx = (p1.x + p2.x) / 2;
            raw.push(p1, { x: mx, y: p1.y }, { x: mx, y: p2.y }, p2);
        }
    } else if (h1 && !h2) {
        const cornerValid =
            ((dir1 === 'right' && end.x >= p1.x) || (dir1 === 'left' && end.x <= p1.x)) &&
            ((dir2 === 'up' && start.y <= p2.y) || (dir2 === 'down' && start.y >= p2.y));
        if (cornerValid) {
            raw.push({ x: end.x, y: start.y });
        } else {
            raw.push(p1, { x: p2.x, y: p1.y }, p2);
        }
    } else {
        const cornerValid =
            ((dir1 === 'down' && end.y >= p1.y) || (dir1 === 'up' && end.y <= p1.y)) &&
            ((dir2 === 'left' && start.x <= p2.x) || (dir2 === 'right' && start.x >= p2.x));
        if (cornerValid) {
            raw.push({ x: start.x, y: end.y });
        } else {
            raw.push(p1, { x: p1.x, y: p2.y }, p2);
        }
    }

    raw.push(end);

    // 去除相邻重合点与共线冗余中间点
    const deduped: Array<{ x: number; y: number }> = [];
    for (const pt of raw) {
        const prev = deduped[deduped.length - 1];
        if (prev && Math.abs(prev.x - pt.x) < 0.01 && Math.abs(prev.y - pt.y) < 0.01) {
            continue;
        }
        deduped.push(pt);
    }

    const simplified: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < deduped.length; i++) {
        if (i > 0 && i < deduped.length - 1) {
            const a = simplified[simplified.length - 1];
            const b = deduped[i];
            const c = deduped[i + 1];
            const sameX = Math.abs(a.x - b.x) < 0.01 && Math.abs(b.x - c.x) < 0.01;
            const sameY = Math.abs(a.y - b.y) < 0.01 && Math.abs(b.y - c.y) < 0.01;
            if (sameX || sameY) {
                continue;
            }
        }
        simplified.push(deduped[i]);
    }

    return simplified;
}

/**
 * 将正交折点序列编码为带二次贝塞尔圆角过渡的 SVG Path 字符串
 */
export function buildRoundedOrthogonalPath(
    points: Array<{ x: number; y: number }>,
    radius: number = 8,
): string {
    if (points.length === 0) {
        return '';
    }
    if (points.length === 1) {
        return `M${points[0].x},${points[0].y}`;
    }

    const cmds: string[] = [`M${points[0].x},${points[0].y}`];

    for (let i = 1; i < points.length - 1; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const next = points[i + 1];

        const dx1 = curr.x - prev.x;
        const dy1 = curr.y - prev.y;
        const len1 = Math.hypot(dx1, dy1);

        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        const len2 = Math.hypot(dx2, dy2);

        const r = Math.min(radius, len1 / 2, len2 / 2);
        if (r <= 0.5) {
            cmds.push(`L${curr.x},${curr.y}`);
            continue;
        }

        const enterX = curr.x - (dx1 / len1) * r;
        const enterY = curr.y - (dy1 / len1) * r;
        const exitX = curr.x + (dx2 / len2) * r;
        const exitY = curr.y + (dy2 / len2) * r;

        cmds.push(`L${enterX},${enterY}`);
        cmds.push(`Q${curr.x},${curr.y} ${exitX},${exitY}`);
    }

    const last = points[points.length - 1];
    cmds.push(`L${last.x},${last.y}`);
    return cmds.join(' ');
}

// 3. 内置圆角正交曼哈顿折线（orthogonal）
registerLine('*', 'orthogonal', {
    template: /*svg*/`
<path class="stroke" d=""></path>
<path class="background" d=""></path>
<polygon class="arrow" points=""></polygon>
    `,
    style: /*css*/`
g[type="orthogonal"] > path.stroke {
    fill: none;
    stroke: var(--ui-color-text-secondary, #8c8c8c);
    stroke-width: 2px;
    transition: stroke 0.2s;
}
g[type="orthogonal"] > path.background {
    fill: none;
    stroke: transparent;
    stroke-width: 10px;
    cursor: pointer;
}
g[type="orthogonal"] > polygon.arrow {
    fill: var(--ui-color-text-secondary, #8c8c8c);
    stroke: none;
    transition: fill 0.2s;
}
g[type="orthogonal"]:hover > path.stroke,
g[type="orthogonal"][selected] > path.stroke {
    stroke: var(--ui-color-primary, #1677ff);
}
g[type="orthogonal"]:hover > polygon.arrow,
g[type="orthogonal"][selected] > polygon.arrow {
    fill: var(--ui-color-primary, #1677ff);
}
    `,
    updateSVGPath($g, _scale, data, line) {
        data.transform(
            !data.line.input.param ? 'shortest' : 'normal',
            !data.line.output.param ? 'shortest' : 'normal',
        );

        const radius =
            typeof line?.details?.radius === 'number' && line.details.radius >= 0
                ? line.details.radius
                : 8;
        const waypoints = computeOrthogonalWaypoints(data);
        const dStr = buildRoundedOrthogonalPath(waypoints, radius);

        const $paths = $g.querySelectorAll('path');
        $paths[0]?.setAttribute('d', dStr);
        $paths[1]?.setAttribute('d', dStr);

        const $arrow = $g.querySelector('polygon');
        if ($arrow && waypoints.length >= 2) {
            const prev = waypoints[waypoints.length - 2];
            const tip = waypoints[waypoints.length - 1];
            const angle = getAngle(prev.x, prev.y, tip.x, tip.y);
            $arrow.setAttribute(
                'points',
                `${tip.x},${tip.y} ${tip.x + 5},${tip.y - 8} ${tip.x - 5},${tip.y - 8}`,
            );
            $arrow.setAttribute(
                'style',
                `transform-origin: ${tip.x}px ${tip.y}px; transform: rotate(${angle - 90}deg)`,
            );
        }
    },
});

// 默认通配回退连线为 curve
registerLine('*', '*', queryLine('*', 'curve'));

// ---- Graph Filter Registry ----

export function registerGraphFilter(graphType: string, info: GraphFliter): void {
    if (!graphTypeMap.has(graphType)) {
        graphTypeMap.set(graphType, generateDefaultGraph());
    }
    const graphInfo = graphTypeMap.get(graphType)!;
    const keys = Object.keys(info) as Array<keyof GraphFliter>;
    keys.forEach((key) => {
        graphInfo.graphFilter[key] = info[key];
    });
}

export function queryGraphFilter(graphType: string, key: keyof GraphFliter) {
    const info = graphTypeMap.get(graphType) || graphTypeMap.get('*')!;
    return info.graphFilter[key] || graphTypeMap.get('*')!.graphFilter[key];
}

// 兼容历史拼写 queryGraphFliter
export const queryGraphFliter = queryGraphFilter;

registerGraphFilter('*', {
    lineFilter(_nodes, _lines, _line, input, output) {
        if (input && output && input.type && output.type && input.type !== output.type) {
            return false;
        }
        if (input && output && (input.type !== output.type) && (input.type !== null || output.type !== null)) {
            return false;
        }
        return true;
    },
});
