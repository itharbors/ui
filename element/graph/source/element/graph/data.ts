'use strict';

import type { PathParamRole, LineInfo, NodeInfo } from '../../interface';

/**
 * 连接点计算方式
 * normal:   默认在元素/端口中心点
 * snap:     吸附到边框四向中点
 * shortest: 变换到中心连线与节点边框的几何交点
 */
export type ParamPointType = 'normal' | 'snap' | 'shortest';

export interface LogicalSize {
    width: number;
    height: number;
}

function readLogicalSize($node: HTMLElement | undefined, scale: number, cached?: LogicalSize): LogicalSize {
    if (cached) {
        return cached;
    }
    if ($node && typeof $node.getBoundingClientRect === 'function') {
        const safeScale = scale > 0 ? scale : 1;
        const rect = $node.getBoundingClientRect();
        return {
            width: (rect.width || 0) / safeScale,
            height: (rect.height || 0) / safeScale,
        };
    }
    return { width: 0, height: 0 };
}

export class ParamConnectData {
    // 起始点（世界坐标）
    x1: number = 0;
    y1: number = 0;

    // 结束点（世界坐标）
    x2: number = 0;
    y2: number = 0;

    // 起始点切线朝向
    r1: PathParamRole = 'all';
    // 结束点切线朝向
    r2: PathParamRole = 'all';

    // 当 r1/r2 为 'all' 时，法向主轴：0 = 水平边进出（左/右），1 = 垂直边进出（上/下）
    d1: 0 | 1 = 1;
    d2: 0 | 1 = 1;

    line: LineInfo;

    private scale: number = 1;
    private $nodeA?: HTMLElement;
    private $nodeB?: HTMLElement;
    private sizeA: LogicalSize;
    private sizeB: LogicalSize;
    nodeA?: NodeInfo;
    nodeB?: NodeInfo;

    constructor(
        line: LineInfo,
        scale: number,
        $nodeA?: HTMLElement,
        $nodeB?: HTMLElement,
        nodeA?: NodeInfo,
        nodeB?: NodeInfo,
        geomA?: LogicalSize,
        geomB?: LogicalSize,
    ) {
        this.line = line;
        this.scale = scale > 0 ? scale : 1;
        this.$nodeA = $nodeA;
        this.$nodeB = $nodeB;
        this.nodeA = nodeA;
        this.nodeB = nodeB;

        this.sizeA = readLogicalSize($nodeA, this.scale, geomA);
        this.sizeB = readLogicalSize($nodeB, this.scale, geomB);

        if (nodeA) {
            this.x1 = nodeA.position.x + this.sizeA.width / 2;
            this.y1 = nodeA.position.y + this.sizeA.height / 2;
        }

        if (nodeB) {
            this.x2 = nodeB.position.x + this.sizeB.width / 2;
            this.y2 = nodeB.position.y + this.sizeB.height / 2;
        }
    }

    getNodeALogicalSize(): LogicalSize {
        return this.sizeA;
    }

    getNodeBLogicalSize(): LogicalSize {
        return this.sizeB;
    }

    getNodeABoundingClientRect(): DOMRect {
        const w = this.sizeA.width * this.scale;
        const h = this.sizeA.height * this.scale;
        return {
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            right: w,
            bottom: h,
            width: w,
            height: h,
            toJSON() {
                return this;
            },
        } as DOMRect;
    }

    getNodeBBoundingClientRect(): DOMRect {
        const w = this.sizeB.width * this.scale;
        const h = this.sizeB.height * this.scale;
        return {
            x: 0,
            y: 0,
            top: 0,
            left: 0,
            right: w,
            bottom: h,
            width: w,
            height: h,
            toJSON() {
                return this;
            },
        } as DOMRect;
    }

    transform(startType: ParamPointType, endType: ParamPointType): void {
        const isSameNode =
            (this.$nodeA !== undefined && this.$nodeA === this.$nodeB) ||
            (this.nodeA !== undefined && this.nodeA === this.nodeB);

        switch (startType) {
            case 'snap':
                snapBorderInput(this, this.sizeA, this.nodeA, this.nodeB);
                break;
            case 'shortest':
                if (!isSameNode) {
                    shortestInput(this, this.sizeA, this.nodeA, this.nodeB);
                }
                break;
        }

        switch (endType) {
            case 'snap':
                snapBorderOutput(this, this.sizeB, this.nodeA, this.nodeB);
                break;
            case 'shortest':
                if (!isSameNode) {
                    shortestOutput(this, this.sizeB, this.nodeA, this.nodeB);
                }
                break;
        }
    }
}

/**
 * 计算从矩形内部点 (x1, y1) 射向外部点 (x2, y2) 的射线与矩形 [x3, x3+w] x [y3, y3+h] 边界的交点。
 * 返回 [交点X, 交点Y, 出射主轴 (0=左右垂直边, 1=上下水平边)]，对水平、垂直及重合坐标完全无 NaN 安全。
 */
export function intersect(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    x3: number,
    y3: number,
    w: number,
    h: number,
): [number, number, 0 | 1] {
    if (w <= 0 || h <= 0) {
        return [x1, y1, 1];
    }
    const dx = x2 - x1;
    const dy = y2 - y1;
    if (dx === 0 && dy === 0) {
        return [x1, y1, 1];
    }

    const x4 = x3 + w;
    const y4 = y3 + h;

    let tx = Infinity;
    if (dx > 0) {
        tx = (x4 - x1) / dx;
    } else if (dx < 0) {
        tx = (x3 - x1) / dx;
    }

    let ty = Infinity;
    if (dy > 0) {
        ty = (y4 - y1) / dy;
    } else if (dy < 0) {
        ty = (y3 - y1) / dy;
    }

    if (tx < ty) {
        const hitX = dx > 0 ? x4 : x3;
        const hitY = y1 + tx * dy;
        return [hitX, hitY, 0];
    }

    const hitX = x1 + ty * dx;
    const hitY = dy > 0 ? y4 : y3;
    return [hitX, hitY, 1];
}

function snapBorderInput(
    data: ParamConnectData,
    sizeA: LogicalSize,
    nodeA?: NodeInfo,
    nodeB?: NodeInfo,
): void {
    if (!nodeA || !nodeB || (sizeA.width === 0 && sizeA.height === 0)) {
        return;
    }
    let r1 = data.r1;
    if (r1 === 'all') {
        const xd = data.x1 - data.x2;
        const yd = data.y1 - data.y2;
        const tl = yd === 0 ? Infinity : Math.abs(xd / yd);
        if (tl <= 1) {
            r1 = yd <= 0 ? 'down' : 'up';
        } else {
            r1 = xd <= 0 ? 'right' : 'left';
        }
    }
    switch (r1) {
        case 'right':
            data.x1 += sizeA.width / 2;
            data.d1 = 0;
            break;
        case 'left':
            data.x1 -= sizeA.width / 2;
            data.d1 = 0;
            break;
        case 'down':
            data.y1 += sizeA.height / 2;
            data.d1 = 1;
            break;
        case 'up':
            data.y1 -= sizeA.height / 2;
            data.d1 = 1;
            break;
    }
}

function snapBorderOutput(
    data: ParamConnectData,
    sizeB: LogicalSize,
    nodeA?: NodeInfo,
    nodeB?: NodeInfo,
): void {
    if (!nodeA || !nodeB || (sizeB.width === 0 && sizeB.height === 0)) {
        return;
    }
    let r2 = data.r2;
    if (r2 === 'all') {
        const xd = data.x1 - data.x2;
        const yd = data.y1 - data.y2;
        const tl = yd === 0 ? Infinity : Math.abs(xd / yd);
        if (tl <= 1) {
            r2 = yd <= 0 ? 'up' : 'down';
        } else {
            r2 = xd <= 0 ? 'left' : 'right';
        }
    }
    switch (r2) {
        case 'right':
            data.x2 += sizeB.width / 2;
            data.d2 = 0;
            break;
        case 'left':
            data.x2 -= sizeB.width / 2;
            data.d2 = 0;
            break;
        case 'down':
            data.y2 += sizeB.height / 2;
            data.d2 = 1;
            break;
        case 'up':
            data.y2 -= sizeB.height / 2;
            data.d2 = 1;
            break;
    }
}

function shortestInput(
    data: ParamConnectData,
    sizeA: LogicalSize,
    nodeA?: NodeInfo,
    nodeB?: NodeInfo,
): void {
    if (!nodeA || !nodeB || (sizeA.width === 0 && sizeA.height === 0)) {
        return;
    }
    const pa = intersect(
        data.x1,
        data.y1,
        data.x2,
        data.y2,
        nodeA.position.x,
        nodeA.position.y,
        sizeA.width,
        sizeA.height,
    );
    data.x1 = pa[0];
    data.y1 = pa[1];
    data.d1 = pa[2];
}

function shortestOutput(
    data: ParamConnectData,
    sizeB: LogicalSize,
    nodeA?: NodeInfo,
    nodeB?: NodeInfo,
): void {
    if (!nodeA || !nodeB || (sizeB.width === 0 && sizeB.height === 0)) {
        return;
    }
    const pb = intersect(
        data.x2,
        data.y2,
        data.x1,
        data.y1,
        nodeB.position.x,
        nodeB.position.y,
        sizeB.width,
        sizeB.height,
    );
    data.x2 = pb[0];
    data.y2 = pb[1];
    data.d2 = pb[2];
}
