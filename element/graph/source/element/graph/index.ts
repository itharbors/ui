'use strict';

import type {
    GraphInfo,
    NodeInfo,
    LineInfo,
    SelectNodeInfo,
    SelectLineInfo,
} from '../../interface';
import type { GraphNodeElement } from '../graph-node';

import { registerElement, BaseElement, style } from '@itharbors/ui-core';
import { clonePlainData, generateUUID, queryParamInfo } from '../utils';
import { GeometryCache } from './geometry';
import {
    renderMesh,
    renderLine,
    bindEventListener,
    resizeCanvas,
    nodeElementMap,
    getCanvasRelativePoint,
} from './utils';
import {
    queryGraphFilter,
    queryGraphOption,
    queryLine,
    eventEmitter,
} from '../../manager';
import type { ParamInfo } from '../../manager';
import type {
    ConnectNodeDetail,
    NodeAddedDetail,
    NodeRemovedDetail,
    NodeChangedDetail,
    NodeSelectedDetail,
    NodeUnselectedDetail,
    NodeConnectedDetail,
    LineAddedDetail,
    LineRemovedDetail,
    LineChangedDetail,
    LineSelectedDetail,
    LineUnselectedDetail,
    SelectLineDetail,
    GraphSelectionChangedDetail,
    GraphDeleteRequestedDetail,
} from '../event-interface';

const PREVIEW_LINE_ID = 'connect-param-line';

const HTML = /*html*/`
<canvas id="meshes"></canvas>
<div id="dom-box">
    <svg id="lines"></svg>
    <div id="nodes"></div>
</div>
<div class="select-box"></div>
`;

const STYLE = /*css*/`
${style.solid}
${style.line}
:host {
    --background-color: var(--ui-color-bg, #1f1f1f);

    display: block;

    border-radius: var(--ui-radius, calc(var(--ui-size-radius, 4) * 1px));
    border: 1px solid var(--ui-color-border, var(--border-color));
    box-sizing: border-box;
    background-color: var(--background-color);

    position: relative;
    overflow: hidden;

    --offset-x: 0px;
    --offset-y: 0px;
    --scale: 1;
}
:host(:focus) {
    outline: none;
}
#meshes {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 0;
    left: 0;
    pointer-events: none;
}
#dom-box {
    position: relative;
    height: 100%;
    width: 100%;
    transform: translate(var(--offset-x), var(--offset-y)) scale(var(--scale));
    will-change: transform;
}
#lines {
    width: 100%;
    height: 100%;
    position: absolute;
    top: 50%;
    left: 50%;
    overflow: visible;
}
v-graph-node {
    position: absolute;
    top: 50%;
    left: 50%;
    transform-origin: center center;
    transform: translateX(0) translateX(var(--offset-x, 0px)) translateY(0) translateY(var(--offset-y, 0px));
    will-change: transform;
}
v-graph-node[moving] {
    z-index: 999;
}
.select-box {
    position: absolute;
    background: var(--ui-color-primary, #1677ff);
    border: 1px solid var(--ui-color-primary, #1677ff);
    opacity: 0.22;
    width: 0;
    height: 0;
    top: 0;
    left: 0;
    pointer-events: none;
    box-sizing: border-box;
}
`;

export class GraphElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['type', 'auto-delete'];
    }

    get HTMLTemplate() {
        return HTML;
    }

    get HTMLStyle() {
        return STYLE;
    }

    get defaultData(): {
        offset: { x: number; y: number };
        calibration: { x: number; y: number };
        selectBox: { x: number; y: number; w: number; h: number };
        scale: number;
        nodes: { [key: string]: NodeInfo | undefined };
        lines: { [key: string]: LineInfo | undefined };
    } {
        return {
            offset: { x: 0, y: 0 },
            calibration: { x: 0, y: 0 },
            selectBox: { x: 0, y: 0, w: 0, h: 0 },
            scale: 1,
            nodes: {},
            lines: {},
        };
    }

    /** 已选中 SVG 连线元素集合（保持向后兼容字段名） */
    __selectLines__: Set<SVGGElement> = new Set();

    public readonly geometryCache = new GeometryCache();

    /** 节点 -> 关联连线 ID 集合 的邻接映射表 */
    private adjacencyMap: Map<string, Set<string>> = new Map();
    private nodeIdToElement: Map<string, GraphNodeElement> = new Map();
    private lineIdToElement: Map<string, SVGGElement> = new Map();

    private selectedNodeIds: Set<string> = new Set();
    private selectedLineIds: Set<string> = new Set();

    private _pendingAddedNodes: Set<string> = new Set();
    private _pendingAddedLines: Set<string> = new Set();
    private _deferredLinesQueue = new Map<string, LineInfo>();

    private _nodesStructureDirty = true;
    private _linesStructureDirty = true;
    private _dirtyMeasureNodeIds: Set<string> = new Set();
    private _dirtyLineIds: Set<string> = new Set();
    private _viewportDirty = true;
    private _canvasSizeDirty = true;

    private _nodeResizeObserver: ResizeObserver | null = null;
    private $canvas: HTMLCanvasElement | null = null;
    private _ctx: CanvasRenderingContext2D | null = null;
    private $domBox: HTMLElement | null = null;
    private $nodesRoot: HTMLElement | null = null;
    private $linesRoot: SVGSVGElement | null = null;
    private $selectBox: HTMLElement | null = null;

    private _spacePressed = false;
    private _connectCleanup: (() => void) | null = null;

    dispatch<T = any>(eventName: string, options?: CustomEventInit<T>): boolean {
        const targetOptions: CustomEventInit<T> = {
            bubbles: false,
            cancelable: false,
            ...options,
        };
        const event = new CustomEvent<T>(eventName, targetOptions);
        return this.dispatchEvent(event);
    }

    public isSpacePressed(): boolean {
        return this._spacePressed;
    }

    private getViewportBox(): { width: number; height: number } {
        if (typeof this.getBoundingClientRect === 'function') {
            const rect = this.getBoundingClientRect();
            if (rect && (rect.width > 0 || rect.height > 0)) {
                return { width: rect.width, height: rect.height };
            }
        }
        return {
            width: (this as any).clientWidth || 0,
            height: (this as any).clientHeight || 0,
        };
    }

    private syncCalibrationIfZero(): void {
        const cal = this.getProperty('calibration');
        if (cal.x === 0 && cal.y === 0) {
            const box = this.getViewportBox();
            if (box.width > 0 || box.height > 0) {
                cal.x = box.width / 2;
                cal.y = box.height / 2;
            }
        }
    }

    /**
     * 将画布局部屏幕坐标 (sx, sy) 转换为图内世界坐标
     */
    convertCoordinate(x: number, y: number): { x: number; y: number } {
        this.syncCalibrationIfZero();
        const calibration = this.getProperty('calibration');
        const offset = this.getProperty('offset');
        const scale = this.getProperty('scale') || 1;

        return {
            x: (x - calibration.x - offset.x) / scale,
            y: (y - calibration.y - offset.y) / scale,
        };
    }

    // ---- Adjacency Helpers ----

    private linkAdjacency(lineId: string, line: LineInfo): void {
        if (lineId === PREVIEW_LINE_ID) {
            return;
        }
        for (const end of [line.input, line.output]) {
            if (!end || end.__fake || !end.node) {
                continue;
            }
            let set = this.adjacencyMap.get(end.node);
            if (!set) {
                set = new Set();
                this.adjacencyMap.set(end.node, set);
            }
            set.add(lineId);
        }
    }

    private unlinkAdjacency(lineId: string, line?: LineInfo): void {
        if (line) {
            for (const end of [line.input, line.output]) {
                if (end && end.node) {
                    this.adjacencyMap.get(end.node)?.delete(lineId);
                }
            }
            return;
        }
        this.adjacencyMap.forEach((set) => set.delete(lineId));
    }

    private rebuildAdjacencyFromLines(): void {
        this.adjacencyMap.clear();
        const lines = this.getProperty('lines');
        for (const id of Object.keys(lines)) {
            const line = lines[id];
            if (line && id !== PREVIEW_LINE_ID) {
                this.linkAdjacency(id, line);
            }
        }
    }

    /** @internal 标记指定节点集合的关联连线为脏，下一帧增量更新 */
    public _markIncidentLinesDirty(nodeIds: string[]): void {
        for (const nodeId of nodeIds) {
            const set = this.adjacencyMap.get(nodeId);
            if (set) {
                set.forEach((lineId) => this._dirtyLineIds.add(lineId));
            }
        }
        if (this._dirtyLineIds.size > 0) {
            this.requestRender();
        }
    }

    // ---- Node CRUD ----

    generateNode(type?: string): NodeInfo {
        return {
            type: type || 'unknown',
            position: { x: 0, y: 0 },
            details: {},
        };
    }

    addNode(node: NodeInfo, id?: string): string {
        const uuid = id || generateUUID();
        const nodes = this.getProperty('nodes') as { [key: string]: NodeInfo | undefined };
        nodes[uuid] = node;

        this._pendingAddedNodes.add(uuid);
        this._dirtyMeasureNodeIds.add(uuid);
        this._nodesStructureDirty = true;
        this.requestRender();
        return uuid;
    }

    removeNode(id: string): NodeInfo | undefined {
        const nodes = this.getProperty('nodes');
        const node = nodes[id];
        if (!node) {
            return undefined;
        }

        // 尚未入图的连线只取消排队，不派发移除事件。
        for (const [lineId, line] of this._deferredLinesQueue) {
            if (line.input.node === id || line.output.node === id) this._deferredLinesQueue.delete(lineId);
        }

        const incident = this.adjacencyMap.get(id);
        if (incident && incident.size > 0) {
            for (const lineId of Array.from(incident)) {
                this.removeLine(lineId);
            }
        }
        this.adjacencyMap.delete(id);

        // 2. 若节点处于选中态，先统一取消选中
        let selectionChanged = false;
        if (this.selectedNodeIds.has(id)) {
            this.selectedNodeIds.delete(id);
            selectionChanged = true;
            this.dispatch<NodeUnselectedDetail>('node-unselected', {
                detail: { id, node },
            });
        }

        // 3. 清理 DOM 与几何缓存
        const $node = this.nodeIdToElement.get(id);
        if ($node) {
            this._nodeResizeObserver?.unobserve($node);
            $node.remove();
            this.nodeIdToElement.delete(id);
        }
        this.geometryCache.delete(id);
        this._pendingAddedNodes.delete(id);
        this._dirtyMeasureNodeIds.delete(id);

        delete nodes[id];
        this._nodesStructureDirty = true;
        this.requestRender();

        if (selectionChanged) {
            this.emitSelectionChanged();
        }

        this.dispatch<NodeRemovedDetail>('node-removed', {
            detail: { id, node },
        });

        return node;
    }

    setNodeDetail(id: string, details: { [key: string]: any }): void {
        const nodes = this.getProperty('nodes');
        const node = nodes[id];
        if (!node) {
            return;
        }
        node.details = details;
        const $node = this.nodeIdToElement.get(id);
        if ($node) {
            $node.data.setProperty('details', details);
            this._dirtyMeasureNodeIds.add(id);
            this._markIncidentLinesDirty([id]);
            this.requestRender();
        }
        this.dispatch<NodeChangedDetail>('node-changed', {
            detail: { id, node },
        });
    }

    getNodeDetail(id: string) {
        const nodes = this.getProperty('nodes');
        const node = nodes[id];
        return node ? node.details : '';
    }

    getNode(id: string): NodeInfo | undefined {
        const nodes = this.data.getProperty('nodes');
        return nodes[id];
    }

    queryNodeElement(id: string): GraphNodeElement | null {
        return (
            this.nodeIdToElement.get(id) ||
            (this.shadowRoot.querySelector(`#nodes > v-graph-node[node-uuid="${id}"]`) as GraphNodeElement | null)
        );
    }

    // ---- Line CRUD ----

    generateLine(type?: string, details?: { [key: string]: any }): LineInfo {
        return {
            type: type || 'straight',
            details: details || {},
            input: { node: '' },
            output: { node: '' },
        };
    }

    private resolvePortParamInfo(nodeId: string, paramName?: string): ParamInfo | undefined {
        if (!paramName) {
            return undefined;
        }
        const cached = this.geometryCache.getPortGeometry(nodeId, paramName);
        if (cached) {
            return {
                direction: cached.direction,
                type: cached.type,
                name: cached.name,
                role: cached.role,
            };
        }
        return queryParamInfo(this, nodeId, paramName);
    }

    private isNodeDOMMountedAndReady(nodeId: string): boolean {
        if (this._pendingAddedNodes.has(nodeId)) {
            return false;
        }
        return this.nodeIdToElement.has(nodeId);
    }

    addLine(line: LineInfo, id?: string): string | undefined {
        const uuid = id || generateUUID();
        const nodes = this.data.getProperty('nodes') as { [key: string]: NodeInfo | undefined };
        const lines = this.data.getProperty('lines') as { [key: string]: LineInfo | undefined };

        // Reserve IDs immediately. Never overwrite an edge still indexed by its old endpoints.
        if (uuid === PREVIEW_LINE_ID || lines[uuid] || this._deferredLinesQueue.has(uuid)) return undefined;

        const inputNodeId = line.input?.node;
        const outputNodeId = line.output?.node;

        const endpointsReady =
            this.isConnected &&
            Boolean(this.$nodesRoot) &&
            !this._nodesStructureDirty &&
            Boolean(nodes[inputNodeId]) &&
            Boolean(nodes[outputNodeId]) &&
            this.isNodeDOMMountedAndReady(inputNodeId) &&
            this.isNodeDOMMountedAndReady(outputNodeId);

        if (endpointsReady) {
            const graphType = this.data.getAttribute('type') || 'default';
            const lineFilter = queryGraphFilter(graphType, 'lineFilter');
            const inputParam = this.resolvePortParamInfo(inputNodeId, line.input.param);
            const outputParam = this.resolvePortParamInfo(outputNodeId, line.output.param);

            if (lineFilter && !lineFilter(nodes, lines, line, inputParam, outputParam)) {
                return undefined;
            }

            lines[uuid] = line;
            this.linkAdjacency(uuid, line);
            this._pendingAddedLines.add(uuid);
            this._dirtyLineIds.add(uuid);
            this.requestRender();
            return uuid;
        }

        // 若起止节点属于同帧刚调用 addNode 尚未完成 DOM 挂载的节点，进入确定性帧内队列在 Step 3 校验
        this._deferredLinesQueue.set(uuid, line);
        this.requestRender();
        return uuid;
    }

    removeLine(id: string): LineInfo | undefined {
        // 先检查是否仍在同帧待定队列中
        const pending = this._deferredLinesQueue.get(id);
        if (pending) {
            this._deferredLinesQueue.delete(id);
            return pending;
        }

        const lines = this.getProperty('lines');
        const line = lines[id];
        if (!line) {
            return undefined;
        }

        let selectionChanged = false;
        if (this.selectedLineIds.has(id)) {
            this.selectedLineIds.delete(id);
            selectionChanged = true;
            const $g = this.lineIdToElement.get(id);
            if ($g) {
                $g.removeAttribute('selected');
                this.__selectLines__.delete($g);
            }
            if (id !== PREVIEW_LINE_ID) {
                this.dispatch<LineUnselectedDetail>('line-unselected', {
                    detail: { id, line },
                });
            }
        }

        this.unlinkAdjacency(id, line);
        delete lines[id];
        this._pendingAddedLines.delete(id);
        this._dirtyLineIds.delete(id);

        const $g = this.lineIdToElement.get(id);
        if ($g) {
            this.__selectLines__.delete($g);
            $g.remove();
            this.lineIdToElement.delete(id);
        }

        this.requestRender();

        if (selectionChanged) {
            this.emitSelectionChanged();
        }

        if (id !== PREVIEW_LINE_ID) {
            this.dispatch<LineRemovedDetail>('line-removed', {
                detail: { id, line },
            });
        }
        return line;
    }

    setLineDetail(id: string, details: { [key: string]: any }): void {
        const lines = this.getProperty('lines');
        const line = lines[id];
        if (!line) {
            return;
        }
        line.details = details;
        this._dirtyLineIds.add(id);
        this.requestRender();

        this.dispatch<LineChangedDetail>('line-changed', {
            detail: { id, line },
        });
    }

    getLineDetails(id: string) {
        const lines = this.getProperty('lines');
        const line = lines[id];
        return line ? line.details : '';
    }

    getLine(id: string): LineInfo | undefined {
        const lines = this.data.getProperty('lines');
        return lines ? lines[id] : undefined;
    }

    queryLineElement(id: string): SVGGElement | null {
        return (
            this.lineIdToElement.get(id) ||
            (this.shadowRoot.querySelector(`#lines > g[line-uuid="${id}"]`) as SVGGElement | null)
        );
    }

    clear(): void {
        this.stopConnect();
        this._clearAllSelectionsWithSummary();

        this._pendingAddedNodes.clear();
        this._pendingAddedLines.clear();
        this._deferredLinesQueue.clear();
        this._dirtyLineIds.clear();
        this._dirtyMeasureNodeIds.clear();
        this.adjacencyMap.clear();
        this.geometryCache.clear();

        this.setProperty('nodes', {});
        this.setProperty('lines', {});
        this._nodesStructureDirty = true;
        this._linesStructureDirty = true;
        this.requestRender();
    }

    // ---- Selection Management & Unified Host Events ----

    private emitSelectionChanged(): void {
        this.dispatch<GraphSelectionChangedDetail>('selection-changed', {
            detail: {
                nodes: this.getSelectedNodeList(),
                lines: this.getSelectedLineList(),
            },
        });
    }

    private setNodeSelectedState(id: string, selected: boolean): boolean {
        const nodes = this.getProperty('nodes');
        const node = nodes[id];
        if (!node) {
            return false;
        }
        const currentlySelected = this.selectedNodeIds.has(id);
        if (currentlySelected === selected) {
            return false;
        }

        const $node = this.nodeIdToElement.get(id) || nodeElementMap.get(node);
        if (selected) {
            this.selectedNodeIds.add(id);
            $node?.setProperty('selected', true);
            this.dispatch<NodeSelectedDetail>('node-selected', {
                detail: { id, node },
            });
        } else {
            this.selectedNodeIds.delete(id);
            $node?.setProperty('selected', false);
            this.dispatch<NodeUnselectedDetail>('node-unselected', {
                detail: { id, node },
            });
        }
        return true;
    }

    private setLineSelectedState(id: string, selected: boolean): boolean {
        if (id === PREVIEW_LINE_ID) {
            return false;
        }
        const lines = this.getProperty('lines');
        const line = lines[id];
        if (!line) {
            return false;
        }
        const currentlySelected = this.selectedLineIds.has(id);
        if (currentlySelected === selected) {
            return false;
        }

        const $g = this.lineIdToElement.get(id);
        if (selected) {
            this.selectedLineIds.add(id);
            if ($g) {
                $g.setAttribute('selected', '');
                this.__selectLines__.add($g);
            }
            this.dispatch<LineSelectedDetail>('line-selected', {
                detail: { id, line },
            });
        } else {
            this.selectedLineIds.delete(id);
            if ($g) {
                $g.removeAttribute('selected');
                this.__selectLines__.delete($g);
            }
            this.dispatch<LineUnselectedDetail>('line-unselected', {
                detail: { id, line },
            });
        }
        return true;
    }

    /** @internal */
    public _handleInternalSelectNode(
        $node: GraphNodeElement,
        clearNodes: boolean,
        clearLines: boolean,
    ): void {
        const uuid = $node.getAttribute('node-uuid') || '';
        if (!uuid) {
            return;
        }
        let changed = false;
        if (clearLines) {
            changed = this._clearLinesInternal() || changed;
        }
        if (clearNodes) {
            for (const existingId of Array.from(this.selectedNodeIds)) {
                if (existingId !== uuid) {
                    changed = this.setNodeSelectedState(existingId, false) || changed;
                }
            }
        }
        changed = this.setNodeSelectedState(uuid, true) || changed;
        if (changed) {
            this.emitSelectionChanged();
        }
    }

    /** @internal */
    public _handleInternalUnselectNode($node: GraphNodeElement): void {
        const uuid = $node.getAttribute('node-uuid') || '';
        if (!uuid) {
            return;
        }
        if (this.setNodeSelectedState(uuid, false)) {
            this.emitSelectionChanged();
        }
    }

    /** @internal */
    public _handleInternalSelectLine($g: SVGGElement, additive: boolean): void {
        const uuid = $g.getAttribute('line-uuid') || '';
        if (!uuid || uuid === PREVIEW_LINE_ID) {
            return;
        }
        let changed = false;
        if (!additive) {
            changed = this._clearNodesInternal() || changed;
            for (const existingId of Array.from(this.selectedLineIds)) {
                if (existingId !== uuid) {
                    changed = this.setLineSelectedState(existingId, false) || changed;
                }
            }
        }
        changed = this.setLineSelectedState(uuid, true) || changed;
        if (changed) {
            this.emitSelectionChanged();
        }
    }

    /** @internal */
    public _handleInternalUnselectLine($g: SVGGElement): void {
        const uuid = $g.getAttribute('line-uuid') || '';
        if (!uuid) {
            return;
        }
        if (this.setLineSelectedState(uuid, false)) {
            this.emitSelectionChanged();
        }
    }

    private _clearLinesInternal(): boolean {
        let changed = false;
        for (const id of Array.from(this.selectedLineIds)) {
            changed = this.setLineSelectedState(id, false) || changed;
        }
        return changed;
    }

    private _clearNodesInternal(): boolean {
        let changed = false;
        for (const id of Array.from(this.selectedNodeIds)) {
            changed = this.setNodeSelectedState(id, false) || changed;
        }
        return changed;
    }

    /** @internal */
    public _clearAllSelectionsWithSummary(): void {
        const c1 = this._clearLinesInternal();
        const c2 = this._clearNodesInternal();
        if (c1 || c2) {
            this.emitSelectionChanged();
        }
    }

    getSelectedNodeList(): SelectNodeInfo[] {
        const nodeList: SelectNodeInfo[] = [];
        const nodes = this.getProperty('nodes');
        for (const id of this.selectedNodeIds) {
            const node = nodes[id];
            if (node) {
                nodeList.push({ id, target: node });
            }
        }
        return nodeList;
    }

    getSelectedLineList(): SelectLineInfo[] {
        const lineList: SelectLineInfo[] = [];
        const lines = this.getProperty('lines');
        for (const id of this.selectedLineIds) {
            const line = lines[id];
            if (line) {
                lineList.push({ id, target: line });
            }
        }
        return lineList;
    }

    /**
     * 清空所有已选中连线（统一在 <v-graph> 宿主派发 line-unselected 与 selection-changed）
     */
    clearAllLineSelected(): void {
        if (this._clearLinesInternal()) {
            this.emitSelectionChanged();
        }
    }

    /**
     * 清空所有已选中节点（统一在 <v-graph> 宿主派发 node-unselected 与 selection-changed）
     */
    clearAllBlockSelected(): void {
        if (this._clearNodesInternal()) {
            this.emitSelectionChanged();
        }
    }

    // ---- Dual-Mode Connection (Drag-to-Connect & Click-to-Connect) ----

    private resolveConnectTargetFromPointOrEvent(
        event: PointerEvent | MouseEvent,
    ): { nodeId: string; param?: string; paramDirection?: 'input' | 'output' } | null {
        const extractFromElement = (
            el: Element | null | undefined,
        ): { nodeId: string; param?: string; paramDirection?: 'input' | 'output' } | null => {
            if (!el || !el.tagName) {
                return null;
            }
            const tag = el.tagName.toLowerCase();
            if (tag === 'v-graph-node-param') {
                const name = el.getAttribute('name') || undefined;
                const dirAttr = el.getAttribute('direction');
                const paramDirection =
                    dirAttr === 'input' || dirAttr === 'output' ? dirAttr : undefined;
                const root = el.getRootNode() as ShadowRoot | undefined;
                const hostNode = root?.host;
                const nodeId = hostNode?.getAttribute?.('node-uuid');
                if (nodeId) {
                    return { nodeId, param: name, paramDirection };
                }
            }
            if (tag === 'v-graph-node') {
                const nodeId = el.getAttribute('node-uuid');
                if (nodeId) {
                    return { nodeId };
                }
            }
            return null;
        };

        // 1. 优先从 composedPath / event.target 提取（同时兼容真实浏览器与单测合成事件）
        if (typeof (event as any).composedPath === 'function') {
            const path = (event as any).composedPath() as EventTarget[];
            for (const item of path) {
                const hit = extractFromElement(item as Element);
                if (hit) {
                    return hit;
                }
            }
        }
        let cur: any = event.target;
        while (cur && cur !== this && cur !== this.shadowRoot) {
            const hit = extractFromElement(cur);
            if (hit) {
                return hit;
            }
            cur = cur.parentNode || cur.host || null;
        }

        // 2. 在浏览器拖拽释放时（若 pointerdown 在起始端口，event.target 可能不在目标 Shadow DOM 内），通过 shadowRoot.elementFromPoint 穿透查询
        const cx = event.clientX;
        const cy = event.clientY;
        if (
            typeof cx === 'number' &&
            typeof cy === 'number' &&
            typeof (this.shadowRoot as any).elementFromPoint === 'function'
        ) {
            let outerEl = (this.shadowRoot as any).elementFromPoint(cx, cy) as Element | null;
            while (outerEl && outerEl !== (this.shadowRoot as any)) {
                if (outerEl.tagName && outerEl.tagName.toLowerCase() === 'v-graph-node') {
                    const nodeShadow = (outerEl as HTMLElement).shadowRoot as any;
                    if (nodeShadow && typeof nodeShadow.elementFromPoint === 'function') {
                        let innerEl = nodeShadow.elementFromPoint(cx, cy) as Element | null;
                        while (innerEl && innerEl !== nodeShadow) {
                            const paramHit = extractFromElement(innerEl);
                            if (paramHit) {
                                return paramHit;
                            }
                            innerEl = innerEl.parentElement;
                        }
                    }
                    return extractFromElement(outerEl);
                }
                outerEl = outerEl.parentElement;
            }
        }

        return null;
    }

    private completeActiveConnect(
        targetNodeId: string,
        targetParam?: string,
        targetDirection?: 'input' | 'output',
    ): boolean {
        const previewLine = this.getLine(PREVIEW_LINE_ID);
        if (!previewLine) {
            return false;
        }

        const fixedSide: 'input' | 'output' = previewLine.input.__fake ? 'output' : 'input';
        const fakeSide: 'input' | 'output' = fixedSide === 'input' ? 'output' : 'input';

        // 防止端口连回完全相同的同一端口
        if (
            previewLine[fixedSide].node === targetNodeId &&
            previewLine[fixedSide].param !== undefined &&
            previewLine[fixedSide].param === targetParam
        ) {
            return false;
        }
        // 若是同向端口互连（如 input -> input），拦截无效连接
        if (
            targetDirection &&
            ((fixedSide === 'input' && targetDirection === 'output') ||
                (fixedSide === 'output' && targetDirection === 'input')) &&
            previewLine[fixedSide].param !== undefined &&
            targetParam !== undefined
        ) {
            return false;
        }

        const finalizedLine: LineInfo = {
            type: previewLine.type || 'curve',
            details: clonePlainData(previewLine.details || {}),
            input: {
                node: fixedSide === 'input' ? previewLine.input.node : targetNodeId,
                ...(fixedSide === 'input'
                    ? previewLine.input.param !== undefined
                        ? { param: previewLine.input.param }
                        : {}
                    : targetParam !== undefined
                      ? { param: targetParam }
                      : {}),
            },
            output: {
                node: fixedSide === 'output' ? previewLine.output.node : targetNodeId,
                ...(fixedSide === 'output'
                    ? previewLine.output.param !== undefined
                        ? { param: previewLine.output.param }
                        : {}
                    : targetParam !== undefined
                      ? { param: targetParam }
                      : {}),
            },
        };

        this.stopConnect();
        this.dispatch<NodeConnectedDetail>('node-connected', {
            detail: { line: finalizedLine },
        });
        return true;
    }

    /**
     * 启动或完成双模式连线手势（同时支持 Drag-to-Connect 与 Click-to-Connect）
     */
    startConnect(
        lineType: LineInfo['type'],
        nodeUUID: string,
        paramName?: string,
        paramDirection?: 'input' | 'output',
        details?: { [key: string]: any },
        pointerEvent?: PointerEvent | MouseEvent,
    ): void {
        const lines = this.data.getProperty('lines') as { [key: string]: LineInfo | undefined };
        const nodes = this.data.getProperty('nodes') as { [key: string]: NodeInfo | undefined };

        // 已处于 Click-to-Connect 预览态：第二次点击目标完成连线
        if (this.hasConnect()) {
            const ok = this.completeActiveConnect(nodeUUID, paramName, paramDirection);
            if (!ok) {
                this.stopConnect();
            }
            return;
        }

        const line = this.generateLine(lineType || 'curve', details);
        const fake = this.generateNode('__fake__');
        const sourceNode = nodes[nodeUUID];

        if (pointerEvent && (typeof pointerEvent.clientX === 'number' || typeof pointerEvent.pageX === 'number')) {
            const local = getCanvasRelativePoint(this, pointerEvent);
            const worldPt = this.convertCoordinate(local.x, local.y);
            fake.position.x = worldPt.x;
            fake.position.y = worldPt.y;
        } else if (sourceNode) {
            const geom = this.geometryCache.getNodeGeometry(nodeUUID);
            const portGeom = paramName ? this.geometryCache.getPortGeometry(nodeUUID, paramName) : undefined;
            fake.position.x = sourceNode.position.x + (geom ? geom.width / 2 : 0) + (portGeom ? portGeom.x : 1);
            fake.position.y = sourceNode.position.y + (geom ? geom.height / 2 : 0) + (portGeom ? portGeom.y : 1);
        }

        if (paramDirection === 'input') {
            line.output.node = nodeUUID;
            if (paramName !== undefined) line.output.param = paramName;
            line.input.__fake = fake;
        } else if (paramDirection === 'output') {
            line.input.node = nodeUUID;
            if (paramName !== undefined) line.input.param = paramName;
            line.output.__fake = fake;
        } else {
            line.input.node = nodeUUID;
            line.output.__fake = fake;
        }

        lines[PREVIEW_LINE_ID] = line;
        this._dirtyLineIds.add(PREVIEW_LINE_ID);
        this.requestRender();

        const startClientX = pointerEvent ? pointerEvent.clientX ?? pointerEvent.pageX ?? 0 : 0;
        const startClientY = pointerEvent ? pointerEvent.clientY ?? pointerEvent.pageY ?? 0 : 0;
        const hasInitialPointer = Boolean(
            pointerEvent && (typeof pointerEvent.clientX === 'number' || typeof pointerEvent.pageX === 'number'),
        );
        let hasDragged = false;

        const docTarget: EventTarget | undefined =
            typeof document !== 'undefined' && typeof document.addEventListener === 'function'
                ? document
                : undefined;

        const onPointerMove = (evt: Event) => {
            const pe = evt as PointerEvent;
            const cx = pe.clientX ?? pe.pageX ?? 0;
            const cy = pe.clientY ?? pe.pageY ?? 0;
            if (hasInitialPointer && !hasDragged && Math.hypot(cx - startClientX, cy - startClientY) >= 4) {
                hasDragged = true;
            }
            const local = getCanvasRelativePoint(this, pe);
            const worldPt = this.convertCoordinate(local.x, local.y);
            fake.position.x = worldPt.x;
            fake.position.y = worldPt.y;
            this._dirtyLineIds.add(PREVIEW_LINE_ID);
            this.requestRender();
        };

        const onInitialPointerUp = (evt: Event) => {
            docTarget?.removeEventListener('pointerup', onInitialPointerUp, true);
            const pe = evt as PointerEvent;
            const cx = pe.clientX ?? pe.pageX ?? 0;
            const cy = pe.clientY ?? pe.pageY ?? 0;
            if (hasInitialPointer && Math.hypot(cx - startClientX, cy - startClientY) >= 4) {
                hasDragged = true;
            }

            const hit = this.resolveConnectTargetFromPointOrEvent(pe);
            const isSameSource =
                hit !== null &&
                hit.nodeId === nodeUUID &&
                (hit.param || undefined) === (paramName || undefined);

            if (hit && !isSameSource) {
                // 模式 A（Drag-to-Connect）：拖拽至有效目标端口/节点上释放，直接完成连接
                const ok = this.completeActiveConnect(hit.nodeId, hit.param, hit.paramDirection);
                if (!ok) {
                    this.stopConnect();
                }
                return;
            }

            if (hasDragged) {
                // 拖拽至空白区域释放：直接取消连接
                this.stopConnect();
            }
            // 模式 B（Click-to-Connect）：原地轻点释放（位移 < 4px），保持预览线跟随指针直至下次点击或 Esc
        };

        if (docTarget) {
            docTarget.addEventListener('pointermove', onPointerMove, { signal: this.mountSignal });
            docTarget.addEventListener('pointerup', onInitialPointerUp, {
                capture: true,
                signal: this.mountSignal,
            });
        } else {
            this.addEventListener('pointermove', onPointerMove, { signal: this.mountSignal });
        }

        this._connectCleanup = () => {
            if (docTarget) {
                docTarget.removeEventListener('pointermove', onPointerMove);
                docTarget.removeEventListener('pointerup', onInitialPointerUp, true);
            } else {
                this.removeEventListener('pointermove', onPointerMove);
            }
        };
    }

    hasConnect(): boolean {
        return Boolean(this.getLine(PREVIEW_LINE_ID));
    }

    stopConnect(): void {
        if (this._connectCleanup) {
            this._connectCleanup();
            this._connectCleanup = null;
        }
        const lines = this.data.getProperty('lines');
        if (lines[PREVIEW_LINE_ID]) {
            delete lines[PREVIEW_LINE_ID];
            const $g = this.lineIdToElement.get(PREVIEW_LINE_ID);
            if ($g) {
                $g.remove();
                this.lineIdToElement.delete(PREVIEW_LINE_ID);
            }
            this.requestRender();
        }
    }

    // ---- Viewport Navigation & Graph Serialization (fitView / focusNode / exportGraph / importGraph) ----

    /**
     * 自适应缩放并平移视口，使所有节点留白 padding（默认 40px）居中完整展示
     */
    fitView(padding: number = 40): void {
        const nodes = this.getProperty('nodes');
        const ids = Object.keys(nodes).filter((id) => Boolean(nodes[id]));
        if (ids.length === 0) {
            this.setProperty('scale', 1);
            this.setProperty('offset', { x: 0, y: 0 });
            return;
        }

        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        for (const id of ids) {
            const node = nodes[id]!;
            const geom = this.geometryCache.getNodeGeometry(id);
            const w = geom && geom.width > 0 ? geom.width : 120;
            const h = geom && geom.height > 0 ? geom.height : 40;
            minX = Math.min(minX, node.position.x);
            minY = Math.min(minY, node.position.y);
            maxX = Math.max(maxX, node.position.x + w);
            maxY = Math.max(maxY, node.position.y + h);
        }

        const box = this.getViewportBox();
        const viewW = box.width > 0 ? box.width : 800;
        const viewH = box.height > 0 ? box.height : 600;

        const contentW = Math.max(1, maxX - minX);
        const contentH = Math.max(1, maxY - minY);
        const availW = Math.max(1, viewW - padding * 2);
        const availH = Math.max(1, viewH - padding * 2);

        const graphType = this.data.getAttribute('type') || 'default';
        const option = queryGraphOption(graphType);
        const minScale = option.minScale ?? 0.2;
        const maxScale = option.maxScale ?? 3.0;

        const targetScale =
            Math.round(
                Math.min(maxScale, Math.max(minScale, Math.min(availW / contentW, availH / contentH))) * 1000,
            ) / 1000;

        const worldCenterX = (minX + maxX) / 2;
        const worldCenterY = (minY + maxY) / 2;

        this.setProperty('scale', targetScale);
        this.setProperty('offset', {
            x: -worldCenterX * targetScale,
            y: -worldCenterY * targetScale,
        });
    }

    /**
     * 保持当前 scale 不变，平移视口使指定节点的几何中心对齐至视口正中心
     */
    focusNode(id: string): boolean {
        const nodes = this.getProperty('nodes');
        const node = nodes[id];
        if (!node) {
            return false;
        }
        const scale = this.getProperty('scale') || 1;
        const geom = this.geometryCache.getNodeGeometry(id);
        const centerX = node.position.x + (geom ? geom.width / 2 : 0);
        const centerY = node.position.y + (geom ? geom.height / 2 : 0);

        this.setProperty('offset', {
            x: -centerX * scale,
            y: -centerY * scale,
        });
        return true;
    }

    /**
     * 导出纯 JSON 图快照（深拷贝并自动剔除临时预览连线与 __fake 字段）
     */
    exportGraph(): GraphInfo {
        const graphType = this.data.getAttribute('type') || 'default';
        const option = clonePlainData(queryGraphOption(graphType));
        const scale = this.getProperty('scale');
        const offset = clonePlainData(this.getProperty('offset'));

        const rawNodes = this.getProperty('nodes');
        const exportedNodes: { [uuid: string]: NodeInfo } = {};
        for (const id of Object.keys(rawNodes)) {
            const node = rawNodes[id];
            if (node) {
                exportedNodes[id] = clonePlainData(node);
            }
        }

        const rawLines = this.getProperty('lines');
        const exportedLines: { [uuid: string]: LineInfo } = {};
        for (const id of Object.keys(rawLines)) {
            if (id === PREVIEW_LINE_ID) {
                continue;
            }
            const line = rawLines[id];
            if (line && !line.input.__fake && !line.output.__fake) {
                exportedLines[id] = clonePlainData(line);
            }
        }
        // 包含同帧尚未冲刷的待定连线快照
        for (const [id, line] of this._deferredLinesQueue) {
            exportedLines[id] = clonePlainData(line);
        }

        return {
            version: 1,
            scale,
            offset,
            option,
            nodes: exportedNodes,
            lines: exportedLines,
        };
    }

    /**
     * 清空当前图并在单帧内确定性恢复 scale、offset、nodes 与 lines
     */
    importGraph(data: GraphInfo): void {
        // Validate and clone first so an invalid import cannot clear the current drawing.
        const dictionary = (value: unknown) => !!value && typeof value === 'object' && !Array.isArray(value);
        if (!data || data.version !== 1 || !dictionary(data.nodes) || !dictionary(data.lines)) return;

        const nextScale = Number.isFinite(data.scale) && data.scale > 0 ? data.scale : 1;
        const nextOffset =
            data.offset && Number.isFinite(data.offset.x) && Number.isFinite(data.offset.y)
                ? { x: data.offset.x, y: data.offset.y }
                : { x: 0, y: 0 };

        const importedNodes: GraphInfo['nodes'] = {};
        for (const [id, node] of Object.entries(data.nodes)) {
            if (!id || id === '__proto__' || typeof node?.type !== 'string' ||
                !Number.isFinite(node.position?.x) || !Number.isFinite(node.position?.y)) return;
            importedNodes[id] = clonePlainData(node);
        }
        const importedLines: GraphInfo['lines'] = {};
        for (const [id, line] of Object.entries(data.lines)) {
            if (id === PREVIEW_LINE_ID) continue;
            if (!id || id === '__proto__' || typeof line?.type !== 'string' ||
                typeof line.input?.node !== 'string' || typeof line.output?.node !== 'string' ||
                !Object.prototype.hasOwnProperty.call(importedNodes, line.input.node) ||
                !Object.prototype.hasOwnProperty.call(importedNodes, line.output.node)) return;
            importedLines[id] = clonePlainData(line);
        }

        this.clear();
        this.setProperty('scale', nextScale);
        this.setProperty('offset', nextOffset);
        this.setProperty('nodes', importedNodes);
        this.setProperty('lines', importedLines);

        this._nodesStructureDirty = true;
        this._linesStructureDirty = true;
        this._viewportDirty = true;
        this.requestRender();
    }

    // ---- Deterministic 4-Step Single-Frame Render Pipeline ----

    private syncNodesStep(scale: number, graphType: string): Set<string> {
        const measuredQueue = new Set<string>(this._dirtyMeasureNodeIds);
        this._dirtyMeasureNodeIds.clear();

        if (!this.$nodesRoot) {
            return measuredQueue;
        }

        const nodes = this.getProperty('nodes');
        const roundedScale = Math.floor(scale * 100) / 100;

        // 1. 更新或清理已挂载的 DOM 节点
        for (const [uuid, $node] of Array.from(this.nodeIdToElement.entries())) {
            const node = nodes[uuid];
            if (!node) {
                this._nodeResizeObserver?.unobserve($node);
                $node.remove();
                this.nodeIdToElement.delete(uuid);
                this.geometryCache.delete(uuid);
                this.selectedNodeIds.delete(uuid);
                continue;
            }

            nodeElementMap.set(node, $node);
            const prevType = $node.getProperty('type');
            const prevGraphType = $node.getProperty('graphType');

            $node.data.setAttribute('node-uuid', uuid);
            $node.data.setProperty('scale', roundedScale);
            $node.data.setProperty('graphType', graphType);
            $node.data.setProperty('type', node.type);
            $node.data.setProperty('position', node.position);
            $node.data.setProperty('details', node.details);

            if (prevType !== node.type || prevGraphType !== graphType || !this.geometryCache.getNodeGeometry(uuid)) {
                measuredQueue.add(uuid);
            }
        }

        // 2. 挂载新增的 DOM 节点
        for (const uuid of Object.keys(nodes)) {
            const node = nodes[uuid];
            if (!node || this.nodeIdToElement.has(uuid)) {
                continue;
            }

            const $node = document.createElement('v-graph-node') as GraphNodeElement;
            nodeElementMap.set(node, $node);
            this.nodeIdToElement.set(uuid, $node);
            this.geometryCache.bindElement(uuid, $node);
            this.$nodesRoot.appendChild($node);

            $node.data.setAttribute('node-uuid', uuid);
            $node.data.setProperty('scale', roundedScale);
            $node.data.setProperty('graphType', graphType);
            $node.data.setProperty('type', node.type);
            $node.data.setProperty('position', node.position);
            $node.data.setProperty('details', node.details);
            if (this.selectedNodeIds.has(uuid)) {
                $node.data.setProperty('selected', true);
            }

            $node.data.addPropertyListener('position', (reOffset) => {
                node.position = reOffset;
                this._markIncidentLinesDirty([uuid]);
            });

            this._nodeResizeObserver?.observe($node);
            measuredQueue.add(uuid);
        }

        this._nodesStructureDirty = false;

        // 派发新增节点的 node-added 事件（携带 { id, node }）
        if (this._pendingAddedNodes.size > 0) {
            const addedIds = Array.from(this._pendingAddedNodes);
            this._pendingAddedNodes.clear();
            for (const id of addedIds) {
                const node = nodes[id];
                if (node) {
                    this.dispatch<NodeAddedDetail>('node-added', {
                        detail: { id, node },
                    });
                }
            }
        }

        return measuredQueue;
    }

    private measureGeometryStep(nodeIdsToMeasure: Set<string>, scale: number): void {
        for (const nodeId of nodeIdsToMeasure) {
            const $node = this.nodeIdToElement.get(nodeId);
            if ($node) {
                this.geometryCache.measureNode(nodeId, $node, scale);
            }
        }
    }

    private ensureLineElement(uuid: string, line: LineInfo, graphType: string): SVGGElement {
        let $g = this.lineIdToElement.get(uuid);
        const lineAdapter = queryLine(graphType, line.type);

        // 确保该连线类型的样式已注入一次
        if (!this.shadowRoot.querySelector(`style[line-type="${line.type}"]`)) {
            const $style = document.createElement('style');
            $style.setAttribute('line-type', line.type);
            $style.textContent = lineAdapter.style;
            this.shadowRoot.appendChild($style);
        }

        if ($g && $g.getAttribute('type') === line.type) {
            return $g;
        }

        if ($g) {
            $g.remove();
        }

        $g = (
            typeof document.createElementNS === 'function'
                ? document.createElementNS('http://www.w3.org/2000/svg', 'g')
                : document.createElement('g')
        ) as SVGGElement;
        $g.setAttribute('line-uuid', uuid);
        $g.setAttribute('type', line.type);
        $g.innerHTML = lineAdapter.template;

        if (this.selectedLineIds.has(uuid)) {
            $g.setAttribute('selected', '');
            this.__selectLines__.add($g);
        }

        if (uuid !== PREVIEW_LINE_ID) {
            $g.addEventListener('pointerdown', (event: PointerEvent) => {
                if (typeof event.button === 'number' && event.button !== 0) {
                    return;
                }
                event.preventDefault();
                event.stopPropagation();

                const custom = new CustomEvent<SelectLineDetail>('select-line', {
                    bubbles: false,
                    cancelable: false,
                    detail: {
                        target: $g!,
                        additive: Boolean(event.metaKey || event.ctrlKey),
                    },
                });
                this.shadowRoot.dispatchEvent(custom);
            });
        }

        this.lineIdToElement.set(uuid, $g);
        this.$linesRoot?.appendChild($g);
        return $g;
    }

    private syncLinesStep(scale: number, graphType: string, fullSync: boolean): void {
        if (!this.$linesRoot) {
            return;
        }
        const nodes = this.getProperty('nodes') as { [key: string]: NodeInfo | undefined };
        const lines = this.getProperty('lines') as { [key: string]: LineInfo | undefined };

        // 1. 冲刷同帧待定连线队列，此时 Step 1 & Step 2 已确保所有节点与端口几何信息就绪
        if (this._deferredLinesQueue.size) {
            const batch = this._deferredLinesQueue;
            this._deferredLinesQueue = new Map();
            const lineFilter = queryGraphFilter(graphType, 'lineFilter');

            for (const [id, line] of batch) {
                const inNode = nodes[line.input?.node];
                const outNode = nodes[line.output?.node];
                if (!inNode || !outNode) {
                    continue;
                }
                const inParam = this.resolvePortParamInfo(line.input.node, line.input.param);
                const outParam = this.resolvePortParamInfo(line.output.node, line.output.param);
                if (!lineFilter || lineFilter(nodes, lines, line, inParam, outParam)) {
                    lines[id] = line;
                    this.linkAdjacency(id, line);
                    this._dirtyLineIds.add(id);
                    this._pendingAddedLines.add(id);
                }
            }
        }

        // 2. 全量同步 或 仅增量重算 dirtyLineIds
        if (fullSync || this._linesStructureDirty) {
            this.rebuildAdjacencyFromLines();

            for (const [uuid, $g] of Array.from(this.lineIdToElement.entries())) {
                if (!lines[uuid]) {
                    this.__selectLines__.delete($g);
                    this.selectedLineIds.delete(uuid);
                    $g.remove();
                    this.lineIdToElement.delete(uuid);
                }
            }

            for (const uuid of Object.keys(lines)) {
                const line = lines[uuid];
                if (!line) {
                    continue;
                }
                const $g = this.ensureLineElement(uuid, line, graphType);
                renderLine(graphType, $g, line, lines, nodes, scale, this.geometryCache);
            }

            this._linesStructureDirty = false;
            this._dirtyLineIds.clear();
        } else if (this._dirtyLineIds.size > 0) {
            const dirtyIds = Array.from(this._dirtyLineIds);
            this._dirtyLineIds.clear();

            for (const uuid of dirtyIds) {
                const line = lines[uuid];
                if (!line) {
                    const $old = this.lineIdToElement.get(uuid);
                    if ($old) {
                        this.__selectLines__.delete($old);
                        $old.remove();
                        this.lineIdToElement.delete(uuid);
                    }
                    continue;
                }
                const $g = this.ensureLineElement(uuid, line, graphType);
                renderLine(graphType, $g, line, lines, nodes, scale, this.geometryCache);
            }
        }

        // 3. 派发新增连线的 line-added 事件（携带 { id, line }）
        if (this._pendingAddedLines.size > 0) {
            const addedLineIds = Array.from(this._pendingAddedLines);
            this._pendingAddedLines.clear();
            for (const id of addedLineIds) {
                const line = lines[id];
                if (line && id !== PREVIEW_LINE_ID) {
                    this.dispatch<LineAddedDetail>('line-added', {
                        detail: { id, line },
                    });
                }
            }
        }
    }

    private syncSelectBoxStep(): void {
        if (!this.$selectBox) {
            return;
        }
        const selectBox = this.getProperty('selectBox');
        this.$selectBox.setAttribute(
            'style',
            `top: ${selectBox.y}px; left: ${selectBox.x}px; width: ${selectBox.w}px; height: ${selectBox.h}px;`,
        );

        if (selectBox.x === 0 && selectBox.y === 0 && selectBox.w === 0 && selectBox.h === 0) {
            return;
        }

        let changed = this._clearLinesInternal();

        const worldMin = this.convertCoordinate(selectBox.x, selectBox.y);
        const worldMax = this.convertCoordinate(selectBox.x + selectBox.w, selectBox.y + selectBox.h);
        const boxLeft = Math.min(worldMin.x, worldMax.x);
        const boxRight = Math.max(worldMin.x, worldMax.x);
        const boxTop = Math.min(worldMin.y, worldMax.y);
        const boxBottom = Math.max(worldMin.y, worldMax.y);

        const nodes = this.getProperty('nodes');
        for (const id of Object.keys(nodes)) {
            const node = nodes[id];
            if (!node) {
                continue;
            }
            const geom = this.geometryCache.getNodeGeometry(id);
            const w = geom ? geom.width : 0;
            const h = geom ? geom.height : 0;
            const nodeLeft = node.position.x;
            const nodeRight = node.position.x + w;
            const nodeTop = node.position.y;
            const nodeBottom = node.position.y + h;

            const intersects =
                boxLeft <= nodeRight &&
                boxRight >= nodeLeft &&
                boxTop <= nodeBottom &&
                boxBottom >= nodeTop;

            changed = this.setNodeSelectedState(id, intersects) || changed;
        }

        if (changed) {
            this.emitSelectionChanged();
        }
    }

    private syncViewportStep(scale: number, graphType: string): void {
        const offset = this.getProperty('offset');
        if (this.$domBox) {
            this.$domBox.setAttribute(
                'style',
                `--offset-x: ${offset.x}px; --offset-y: ${offset.y}px; --scale: ${scale};`,
            );
        }

        if (this.$canvas) {
            const box = this.getViewportBox();
            if (this._canvasSizeDirty) {
                resizeCanvas(this, this.$canvas, this._ctx, box);
                this._canvasSizeDirty = false;
            }
            const option = queryGraphOption(graphType);
            renderMesh(this, this._ctx, box, offset, scale, option);
        }
        this._viewportDirty = false;
    }

    protected onRender(changedProps: ReadonlySet<keyof this['defaultData']>): void {
        const scale = this.getProperty('scale') || 1;
        const graphType = this.data.getAttribute('type') || 'default';

        // Step 0: 先同步视口 CSS --scale / --offset，确保后续 getBoundingClientRect 缩放系数一致
        if (this._viewportDirty || changedProps.has('offset') || changedProps.has('scale')) {
            this.syncViewportStep(scale, graphType);
        }

        // Step 1: 节点 DOM 同步
        let measuredNodes: Set<string> = new Set();
        if (this._nodesStructureDirty || changedProps.has('nodes') || this._dirtyMeasureNodeIds.size > 0) {
            measuredNodes = this.syncNodesStep(scale, graphType);
            if (measuredNodes.size > 0) {
                this._markIncidentLinesDirty(Array.from(measuredNodes));
            }
        }

        // Step 2: 新增/变更节点几何测量并写入 GeometryCache
        if (measuredNodes.size > 0) {
            this.measureGeometryStep(measuredNodes, scale);
        }

        // Step 3: 待定连线校验与全量/邻接边增量更新
        this.syncLinesStep(scale, graphType, changedProps.has('lines'));

        // Step 4: 框选同步
        if (changedProps.has('selectBox')) {
            this.syncSelectBoxStep();
        }
    }

    private isEditableTarget(target: EventTarget | null): boolean {
        const el = target as HTMLElement | null;
        if (!el || !el.tagName) {
            return false;
        }
        const tag = el.tagName.toLowerCase();
        return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean((el as any).isContentEditable);
    }

    protected onInit(): void {
        if (!this.hasAttribute('tabindex')) {
            this.setAttribute('tabindex', '0');
        }

        this.$canvas = this.shadowRoot.querySelector('canvas#meshes') as HTMLCanvasElement | null;
        this._ctx =
            this.$canvas && typeof this.$canvas.getContext === 'function'
                ? this.$canvas.getContext('2d')
                : null;
        this.$domBox = this.shadowRoot.querySelector('#dom-box') as HTMLElement | null;
        this.$nodesRoot = this.shadowRoot.querySelector('#nodes') as HTMLElement | null;
        this.$linesRoot = this.shadowRoot.querySelector('#lines') as SVGSVGElement | null;
        this.$selectBox = this.shadowRoot.querySelector('.select-box') as HTMLElement | null;

        this.data.addAttributeListener('type', () => {
            this._nodesStructureDirty = true;
            this._linesStructureDirty = true;
            this._viewportDirty = true;
            this.requestRender();
        });

        this.shadowRoot.addEventListener('connect-node', (event) => {
            const cEvent = event as CustomEvent<ConnectNodeDetail>;
            const { node, param, paramDirection, lineType, details, pointerEvent } = cEvent.detail;
            this.startConnect(lineType, node, param, paramDirection, details, pointerEvent);
        });

        this.shadowRoot.addEventListener('interrupt-connect-node', () => {
            this.stopConnect();
        });
    }

    protected onMounted(signal: AbortSignal): void {
        bindEventListener(this, signal);

        // 监听动态注册的节点/连线/图配置更新
        const onNodeRegistered = (_graph: string, type: string) => {
            const nodes = this.data.getProperty('nodes');
            for (const [uuid, $node] of this.nodeIdToElement.entries()) {
                const node = nodes[uuid];
                if (node && node.type === type) {
                    $node.forceReloadSkin();
                    this._dirtyMeasureNodeIds.add(uuid);
                    this._markIncidentLinesDirty([uuid]);
                }
            }
            this.requestRender();
        };
        const onLineRegistered = () => {
            this._linesStructureDirty = true;
            this.requestRender();
        };
        const onGraphRegistered = (registeredType: string) => {
            const currentType = this.data.getAttribute('type') || 'default';
            if (registeredType === currentType || registeredType === '*') {
                this._viewportDirty = true;
                this.requestRender();
            }
        };

        eventEmitter.addListener('node-registered', onNodeRegistered);
        eventEmitter.addListener('line-registered', onLineRegistered);
        eventEmitter.addListener('graph-registered', onGraphRegistered);
        this.addDisposer(() => {
            eventEmitter.removeListener('node-registered', onNodeRegistered);
            eventEmitter.removeListener('line-registered', onLineRegistered);
            eventEmitter.removeListener('graph-registered', onGraphRegistered);
        });

        // 键盘快捷键：Space 按住平移、Escape 取消连线、Delete / Backspace 删除选中项意图事件
        this.addEventListener(
            'keydown',
            (event: KeyboardEvent) => {
                if (this.isEditableTarget(event.target)) {
                    return;
                }
                if (event.code === 'Space' || event.key === ' ') {
                    this._spacePressed = true;
                    return;
                }
                if (event.key === 'Escape') {
                    if (this.hasConnect()) {
                        event.preventDefault();
                        this.stopConnect();
                    }
                    return;
                }
                if (event.key === 'Delete' || event.key === 'Backspace') {
                    const nodes = this.getSelectedNodeList();
                    const lines = this.getSelectedLineList();
                    if (nodes.length === 0 && lines.length === 0) {
                        return;
                    }
                    event.preventDefault();
                    const notCancelled = this.dispatch<GraphDeleteRequestedDetail>('delete-requested', {
                        cancelable: true,
                        detail: { nodes, lines },
                    });
                    if (
                        notCancelled &&
                        this.hasAttribute('auto-delete') &&
                        this.getAttribute('auto-delete') !== 'false'
                    ) {
                        for (const l of lines) {
                            this.removeLine(l.id);
                        }
                        for (const n of nodes) {
                            this.removeNode(n.id);
                        }
                    }
                }
            },
            { signal },
        );

        this.addEventListener(
            'keyup',
            (event: KeyboardEvent) => {
                if (event.code === 'Space' || event.key === ' ') {
                    this._spacePressed = false;
                }
            },
            { signal },
        );

        this.addEventListener(
            'blur',
            () => {
                this._spacePressed = false;
            },
            { signal },
        );

        // 共享 ResizeObserver：同时监听宿主画布尺寸与所有内部 <v-graph-node> 几何尺寸变更
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver((entries) => {
                let hostResized = false;
                const resizedNodeIds: string[] = [];

                for (const entry of entries) {
                    if (entry.target === this) {
                        hostResized = true;
                    } else {
                        const nodeId = this.geometryCache.getNodeIdByElement(entry.target);
                        if (nodeId) {
                            this._dirtyMeasureNodeIds.add(nodeId);
                            resizedNodeIds.push(nodeId);
                        }
                    }
                }

                if (hostResized) {
                    this._canvasSizeDirty = true;
                    this._viewportDirty = true;
                    this.requestRender();
                }
                if (resizedNodeIds.length > 0) {
                    this._markIncidentLinesDirty(resizedNodeIds);
                    this.requestRender();
                }
            });

            observer.observe(this);
            for (const $node of this.nodeIdToElement.values()) {
                observer.observe($node);
            }
            this._nodeResizeObserver = observer;

            this.addDisposer(() => {
                observer.disconnect();
                this._nodeResizeObserver = null;
            });
        }

        this.addDisposer(() => {
            this.stopConnect();
            this._spacePressed = false;
        });

        this._canvasSizeDirty = true;
        this._viewportDirty = true;
        this._nodesStructureDirty = true;
        this._linesStructureDirty = true;
        this.requestRender();
    }
}

registerElement('graph', GraphElement);
