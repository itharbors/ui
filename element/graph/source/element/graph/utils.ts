'use strict';

import type { GraphNodeElement } from '../graph-node';
import type { GraphElement } from '../index';
import type { NodeInfo, LineInfo, GraphOption } from '../../interface';
import type { GeometryCache } from './geometry';

import { getParamElementOffset } from '../utils';
import { ParamConnectData } from './data';
import { queryGraphOption, queryLine } from '../../manager';
import type {
    MoveNodeDetail,
    SelectLineDetail,
    UnselectLineDetail,
    SelectNodeDetail,
    UnselectNodeDetail,
    NodePositionChangedDetail,
} from '../event-interface';

export const nodeElementMap: WeakMap<NodeInfo, GraphNodeElement> = new WeakMap();

/**
 * 按 window.devicePixelRatio 调整 Canvas 物理像素缓冲区，确保 Retina 高分屏网格锐利
 */
export function resizeCanvas(
    $elem: GraphElement,
    $canvas: HTMLCanvasElement,
    ctx: CanvasRenderingContext2D | null,
    box: { width: number; height: number },
): void {
    const dpr =
        typeof window !== 'undefined' && typeof window.devicePixelRatio === 'number' && window.devicePixelRatio > 0
            ? window.devicePixelRatio
            : 1;

    const cssWidth = Math.max(0, box.width || 0);
    const cssHeight = Math.max(0, box.height || 0);
    const physWidth = Math.max(1, Math.round(cssWidth * dpr));
    const physHeight = Math.max(1, Math.round(cssHeight * dpr));

    if ($canvas.width !== physWidth) {
        $canvas.width = physWidth;
        $canvas.setAttribute('width', String(physWidth));
    }
    if ($canvas.height !== physHeight) {
        $canvas.height = physHeight;
        $canvas.setAttribute('height', String(physHeight));
    }

    if (ctx && typeof ctx.setTransform === 'function') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const calibration = $elem.data.getProperty('calibration');
    calibration.x = cssWidth / 2;
    calibration.y = cssHeight / 2;
}

function readThemeVar($elem: HTMLElement, varName: string, fallback: string): string {
    if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
        try {
            const val = window.getComputedStyle($elem).getPropertyValue(varName);
            if (val && val.trim()) {
                return val.trim();
            }
        } catch {
            // ignore in mock DOM
        }
    }
    return fallback;
}

/**
 * 渲染无限画布网格与原点基准轴（默认接入 @itharbors/ui-core 明暗双主题令牌）
 */
export function renderMesh(
    $elem: GraphElement,
    ctx: CanvasRenderingContext2D | null,
    box: { width: number; height: number },
    offset: { x: number; y: number },
    scale: number,
    option: GraphOption,
): void {
    if (option.backgroundColor) {
        if ($elem.style && typeof $elem.style.setProperty === 'function') {
            $elem.style.setProperty('--background-color', option.backgroundColor);
        } else {
            $elem.setAttribute('style', `--background-color: ${option.backgroundColor};`);
        }
    } else if ($elem.style && typeof $elem.style.removeProperty === 'function') {
        $elem.style.removeProperty('--background-color');
    }

    if (!ctx || box.width <= 0 || box.height <= 0) {
        return;
    }

    ctx.clearRect(0, 0, box.width, box.height);

    const baseGridSize = option.gridSize ?? 50;
    if (baseGridSize <= 0) {
        return;
    }

    const step = baseGridSize * scale;
    const gridColor = option.gridColor || readThemeVar($elem, '--ui-color-grid', '#3a3a3a');
    const originColor = option.originPointColor || readThemeVar($elem, '--ui-color-text-secondary', '#8c8c8c');

    const center = {
        x: Math.round(box.width / 2) + 0.5 + offset.x,
        y: Math.round(box.height / 2) + 0.5 + offset.y,
    };

    if (step >= 4) {
        ctx.beginPath();

        const startX = ((center.x % step) + step) % step;
        for (let x = startX; x <= box.width; x += step) {
            ctx.moveTo(x, 0);
            ctx.lineTo(x, box.height);
        }

        const startY = ((center.y % step) + step) % step;
        for (let y = startY; y <= box.height; y += step) {
            ctx.moveTo(0, y);
            ctx.lineTo(box.width, y);
        }

        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.stroke();
    }

    if (option.showOriginPoint) {
        ctx.beginPath();
        ctx.moveTo(center.x, 0);
        ctx.lineTo(center.x, box.height);
        ctx.moveTo(0, center.y);
        ctx.lineTo(box.width, center.y);
        ctx.strokeStyle = originColor;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.fillStyle = originColor;
        ctx.arc(center.x, center.y, Math.max(3, 5 * scale), 0, 2 * Math.PI, true);
        ctx.fill();
    }
}

/**
 * 基于 GeometryCache 零回流计算并更新单条 SVG 连线路径
 */
export function renderLine(
    graphType: string,
    $line: SVGGElement,
    line: LineInfo,
    lines: { [key: string]: LineInfo | undefined },
    nodes: { [key: string]: NodeInfo | undefined },
    scale: number,
    geometryCache?: GeometryCache,
): void {
    const isFakeA = Boolean(line.input.__fake);
    const isFakeB = Boolean(line.output.__fake);
    const nodeA = line.input.__fake || nodes[line.input.node];
    const nodeB = line.output.__fake || nodes[line.output.node];

    if (!nodeA || !nodeB) {
        return;
    }

    const $nodeA = isFakeA ? undefined : nodeElementMap.get(nodeA);
    const $nodeB = isFakeB ? undefined : nodeElementMap.get(nodeB);

    const geomA = isFakeA
        ? { width: 0, height: 0 }
        : geometryCache?.getNodeGeometry(line.input.node);
    const geomB = isFakeB
        ? { width: 0, height: 0 }
        : geometryCache?.getNodeGeometry(line.output.node);

    const d = new ParamConnectData(line, scale, $nodeA, $nodeB, nodeA, nodeB, geomA, geomB);

    if (!isFakeA && line.input.param) {
        const cachedPortA = geometryCache?.getPortGeometry(line.input.node, line.input.param);
        if (cachedPortA && !cachedPortA.hidden) {
            d.x1 += cachedPortA.x;
            d.y1 += cachedPortA.y;
            d.r1 = cachedPortA.role;
        } else if ($nodeA) {
            const offset = getParamElementOffset($nodeA, `v-graph-node-param[name="${line.input.param}"]`);
            if (offset) {
                d.x1 += offset.x / (scale || 1);
                d.y1 += offset.y / (scale || 1);
                d.r1 = offset.role;
            }
        }
    }

    if (!isFakeB && line.output.param) {
        const cachedPortB = geometryCache?.getPortGeometry(line.output.node, line.output.param);
        if (cachedPortB && !cachedPortB.hidden) {
            d.x2 += cachedPortB.x;
            d.y2 += cachedPortB.y;
            d.r2 = cachedPortB.role;
        } else if ($nodeB) {
            const offset = getParamElementOffset($nodeB, `v-graph-node-param[name="${line.output.param}"]`);
            if (offset) {
                d.x2 += offset.x / (scale || 1);
                d.y2 += offset.y / (scale || 1);
                d.r2 = offset.role;
            }
        }
    }

    const lineAdapter = queryLine(graphType, line.type);
    lineAdapter.updateSVGPath($line, scale, d, line, lines);
}

/**
 * 获取指针事件相对 <v-graph> 左上角的稳定画布屏幕坐标 (sx, sy)
 */
export function getCanvasRelativePoint(
    $elem: GraphElement,
    event: { clientX?: number; clientY?: number; pageX?: number; pageY?: number },
): { x: number; y: number } {
    const rect =
        typeof $elem.getBoundingClientRect === 'function'
            ? $elem.getBoundingClientRect()
            : { left: 0, top: 0 };
    const cx = typeof event.clientX === 'number' ? event.clientX : event.pageX || 0;
    const cy = typeof event.clientY === 'number' ? event.clientY : event.pageY || 0;
    return {
        x: cx - (rect.left || 0),
        y: cy - (rect.top || 0),
    };
}

/**
 * 绑定画布级 PointerEvent 交互：
 * - 框选（左键空白）
 * - 平移（中键 / 右键 / Space + 左键，连线全程常驻可见）
 * - 光标中心缩放（Zoom-to-Cursor）
 * - 节点拖拽（支持网格吸附 snapToGrid 与邻接边增量实时更新，不再隐藏 #lines）
 */
export function bindEventListener($elem: GraphElement, signal: AbortSignal): void {
    const docTarget: EventTarget | undefined =
        typeof document !== 'undefined' && typeof document.addEventListener === 'function'
            ? document
            : undefined;

    // 阻止画布内默认浏览器右键菜单
    $elem.shadowRoot.addEventListener(
        'contextmenu',
        (event) => {
            event.stopPropagation();
            event.preventDefault();
        },
        { signal },
    );

    // 内部协调事件：连线选中/取消选中
    $elem.shadowRoot.addEventListener(
        'select-line',
        (event) => {
            const cEvent = event as CustomEvent<SelectLineDetail>;
            const additive = Boolean(cEvent.detail.additive);
            $elem._handleInternalSelectLine(cEvent.detail.target, additive);
        },
        { signal },
    );
    $elem.shadowRoot.addEventListener(
        'unselect-line',
        (event) => {
            const cEvent = event as CustomEvent<UnselectLineDetail>;
            $elem._handleInternalUnselectLine(cEvent.detail.target);
        },
        { signal },
    );
    $elem.shadowRoot.addEventListener(
        'clear-select-line',
        () => {
            $elem.clearAllLineSelected();
        },
        { signal },
    );

    // 内部协调事件：节点选中/取消选中
    $elem.shadowRoot.addEventListener(
        'select-node',
        (event) => {
            const cEvent = event as CustomEvent<SelectNodeDetail>;
            $elem._handleInternalSelectNode(
                cEvent.detail.target,
                cEvent.detail.clearNodes,
                cEvent.detail.clearLines,
            );
        },
        { signal },
    );
    $elem.shadowRoot.addEventListener(
        'unselect-node',
        (event) => {
            const cEvent = event as CustomEvent<UnselectNodeDetail>;
            $elem._handleInternalUnselectNode(cEvent.detail.target);
        },
        { signal },
    );
    $elem.shadowRoot.addEventListener(
        'clear-select-node',
        () => {
            $elem.clearAllBlockSelected();
        },
        { signal },
    );

    // 画布空白处指针按下：框选 或 平移（Space+左键 / 中键 / 右键）
    $elem.addEventListener(
        'pointerdown',
        (event: PointerEvent) => {
            if (typeof $elem.focus === 'function') {
                try {
                    $elem.focus({ preventScroll: true });
                } catch {
                    // ignore in mock DOM
                }
            }

            // Click-to-Connect 预览态下点击画布空白处 -> 取消连线
            if ($elem.hasConnect()) {
                $elem.stopConnect();
                return;
            }

            const button = typeof event.button === 'number' ? event.button : 0;
            const isPanGesture = button === 1 || button === 2 || (button === 0 && $elem.isSpacePressed());

            if (isPanGesture) {
                if (!docTarget) {
                    return;
                }
                const initialOffset = { ...$elem.data.getProperty('offset') };
                const startClientX = event.clientX ?? event.pageX ?? 0;
                const startClientY = event.clientY ?? event.pageY ?? 0;

                const onPointerMove = (moveEvt: Event) => {
                    const pe = moveEvt as PointerEvent;
                    const cx = pe.clientX ?? pe.pageX ?? 0;
                    const cy = pe.clientY ?? pe.pageY ?? 0;
                    $elem.data.setProperty('offset', {
                        x: initialOffset.x + (cx - startClientX),
                        y: initialOffset.y + (cy - startClientY),
                    });
                };

                const onPointerUp = (upEvt: Event) => {
                    const pe = upEvt as PointerEvent;
                    const cx = pe.clientX ?? pe.pageX ?? 0;
                    const cy = pe.clientY ?? pe.pageY ?? 0;
                    if (cx !== startClientX || cy !== startClientY) {
                        upEvt.stopPropagation();
                        upEvt.preventDefault();
                    }
                    docTarget.removeEventListener('pointermove', onPointerMove);
                    docTarget.removeEventListener('pointerup', onPointerUp, true);
                };

                docTarget.addEventListener('pointermove', onPointerMove, { signal });
                docTarget.addEventListener('pointerup', onPointerUp, { capture: true, signal });
                return;
            }

            // 左键框选
            if (button === 0 && docTarget) {
                const startLocal = getCanvasRelativePoint($elem, event);
                const startClientX = event.clientX ?? event.pageX ?? 0;
                const startClientY = event.clientY ?? event.pageY ?? 0;
                let dragged = false;

                const onPointerMove = (moveEvt: Event) => {
                    const pe = moveEvt as PointerEvent;
                    const curLocal = getCanvasRelativePoint($elem, pe);
                    const dx = curLocal.x - startLocal.x;
                    const dy = curLocal.y - startLocal.y;
                    if (!dragged && Math.hypot(dx, dy) < 2) {
                        return;
                    }
                    dragged = true;

                    const boxX = dx >= 0 ? startLocal.x : startLocal.x + dx;
                    const boxY = dy >= 0 ? startLocal.y : startLocal.y + dy;
                    $elem.data.setProperty('selectBox', {
                        x: boxX,
                        y: boxY,
                        w: Math.abs(dx),
                        h: Math.abs(dy),
                    });
                };

                const onPointerUp = (upEvt: Event) => {
                    const pe = upEvt as PointerEvent;
                    const cx = pe.clientX ?? pe.pageX ?? 0;
                    const cy = pe.clientY ?? pe.pageY ?? 0;
                    docTarget.removeEventListener('pointermove', onPointerMove);
                    docTarget.removeEventListener('pointerup', onPointerUp, true);

                    if (dragged) {
                        if (cx !== startClientX || cy !== startClientY) {
                            upEvt.stopPropagation();
                            upEvt.preventDefault();
                        }
                        $elem.data.setProperty('selectBox', { x: 0, y: 0, w: 0, h: 0 });
                    } else if (!pe.metaKey && !pe.ctrlKey && !pe.shiftKey) {
                        // 单击空白处清空选中
                        $elem._clearAllSelectionsWithSummary();
                    }
                };

                docTarget.addEventListener('pointermove', onPointerMove, { signal });
                docTarget.addEventListener('pointerup', onPointerUp, { capture: true, signal });
            }
        },
        { signal },
    );

    // 滚轮 / 触控板光标锚定缩放（Zoom-to-Cursor）
    $elem.addEventListener(
        'wheel',
        (event: WheelEvent) => {
            event.stopPropagation();
            event.preventDefault();

            const graphType = $elem.data.getAttribute('type') || 'default';
            const option = queryGraphOption(graphType);
            const minScale = option.minScale ?? 0.2;
            const maxScale = option.maxScale ?? 3.0;

            const s0 = $elem.data.getProperty('scale') || 1;
            const offset0 = $elem.data.getProperty('offset');
            const cal = $elem.data.getProperty('calibration');

            const localPt = getCanvasRelativePoint($elem, event);
            const sx = localPt.x;
            const sy = localPt.y;

            const absDelta = Math.abs(event.deltaY);
            const factor =
                absDelta >= 40
                    ? event.deltaY < 0
                        ? 1.1
                        : 1 / 1.1
                    : Math.pow(1.002, -event.deltaY);

            const rawScale = s0 * factor;
            const s1 = Math.round(Math.min(maxScale, Math.max(minScale, rawScale)) * 1000) / 1000;
            if (s1 === s0) {
                return;
            }

            const nextOffset = {
                x: sx - cal.x - ((sx - cal.x - offset0.x) / s0) * s1,
                y: sy - cal.y - ((sy - cal.y - offset0.y) / s0) * s1,
            };

            $elem.data.setProperty('scale', s1);
            $elem.data.setProperty('offset', nextOffset);
        },
        { passive: false, signal } as AddEventListenerOptions,
    );

    // 节点拖拽（全程保持 #lines 可见，支持网格吸附与邻接边增量重算）
    $elem.shadowRoot.addEventListener(
        'move-node',
        (event) => {
            if (!docTarget) {
                return;
            }
            const cEvent = event as CustomEvent<MoveNodeDetail>;
            const nodeInfoList = $elem.getSelectedNodeList();

            if (nodeInfoList.length === 0 && cEvent.detail.node) {
                const nodes = $elem.data.getProperty('nodes');
                const uuid = cEvent.detail.node.getAttribute('node-uuid') || '';
                const node = nodes[uuid];
                if (node) {
                    nodeInfoList.push({
                        id: uuid,
                        target: node,
                    });
                }
            }
            if (nodeInfoList.length === 0) {
                return;
            }

            const initEvt = cEvent.detail.pointerEvent;
            let initialized = false;
            let startClientX = initEvt ? initEvt.clientX ?? initEvt.pageX ?? 0 : 0;
            let startClientY = initEvt ? initEvt.clientY ?? initEvt.pageY ?? 0 : 0;

            const startPositions = new Map<string, { x: number; y: number }>();
            for (const info of nodeInfoList) {
                startPositions.set(info.id, {
                    x: info.target.position.x,
                    y: info.target.position.y,
                });
            }

            if (initEvt && (typeof initEvt.clientX === 'number' || typeof initEvt.pageX === 'number')) {
                initialized = true;
            }

            const applyDelta = (clientX: number, clientY: number) => {
                const currentScale = $elem.getProperty('scale') || 1;
                const graphType = $elem.data.getAttribute('type') || 'default';
                const option = queryGraphOption(graphType);
                const snapToGrid = Boolean(option.snapToGrid);
                const snapSize = option.snapSize && option.snapSize > 0 ? option.snapSize : 10;

                const worldDx = (clientX - startClientX) / currentScale;
                const worldDy = (clientY - startClientY) / currentScale;

                const movedNodeIds: string[] = [];
                for (const info of nodeInfoList) {
                    const basePos = startPositions.get(info.id)!;
                    let nextX = basePos.x + worldDx;
                    let nextY = basePos.y + worldDy;
                    if (snapToGrid) {
                        nextX = Math.round(nextX / snapSize) * snapSize;
                        nextY = Math.round(nextY / snapSize) * snapSize;
                    }

                    const $node = nodeElementMap.get(info.target);
                    if ($node) {
                        $node.setAttribute('moving', '');
                        $node.setProperty('position', { x: nextX, y: nextY });
                    }
                    info.target.position = { x: nextX, y: nextY };
                    movedNodeIds.push(info.id);
                }

                // 仅标记移动节点的邻接边并集，在下一帧 onRender 中增量重算
                $elem._markIncidentLinesDirty(movedNodeIds);
            };

            const onPointerMove = (moveEvt: Event) => {
                const pe = moveEvt as PointerEvent;
                const cx = pe.clientX ?? pe.pageX ?? 0;
                const cy = pe.clientY ?? pe.pageY ?? 0;
                if (!initialized) {
                    startClientX = cx;
                    startClientY = cy;
                    initialized = true;
                    return;
                }
                applyDelta(cx, cy);
            };

            const finishMove = () => {
                docTarget.removeEventListener('pointermove', onPointerMove);
                docTarget.removeEventListener('pointerup', onPointerUp, true);
                $elem.shadowRoot.removeEventListener('interrupt-move-node', onInterrupt);

                const moveList: NodePositionChangedDetail['moveList'] = [];
                for (const info of nodeInfoList) {
                    const $node = nodeElementMap.get(info.target);
                    $node?.removeAttribute('moving');

                    const source = startPositions.get(info.id)!;
                    const target = info.target.position;
                    if (source.x !== target.x || source.y !== target.y) {
                        moveList.push({
                            id: info.id,
                            source: { ...source },
                            target: { ...target },
                        });
                    }
                }

                if (moveList.length > 0) {
                    $elem.dispatch<NodePositionChangedDetail>('node-position-changed', {
                        detail: { moveList },
                    });
                }
            };

            const onPointerUp = (upEvt: Event) => {
                const pe = upEvt as PointerEvent;
                if (initialized && (typeof pe.clientX === 'number' || typeof pe.pageX === 'number')) {
                    applyDelta(pe.clientX ?? pe.pageX ?? 0, pe.clientY ?? pe.pageY ?? 0);
                }
                finishMove();
            };

            const onInterrupt = () => {
                finishMove();
            };

            docTarget.addEventListener('pointermove', onPointerMove, { signal });
            docTarget.addEventListener('pointerup', onPointerUp, { capture: true, signal });
            $elem.shadowRoot.addEventListener('interrupt-move-node', onInterrupt, { signal });
        },
        { signal },
    );
}
