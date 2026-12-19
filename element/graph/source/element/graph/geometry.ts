'use strict';

import type { PathParamRole } from '../../interface';

export interface CachedPortGeometry {
    name: string;
    direction: string | null;
    type: string | null;
    role: PathParamRole;
    hidden: boolean;
    /** 相对节点几何中心的未缩放逻辑偏移 X */
    x: number;
    /** 相对节点几何中心的未缩放逻辑偏移 Y */
    y: number;
}

export interface CachedNodeGeometry {
    /** 未缩放逻辑宽度 */
    width: number;
    /** 未缩放逻辑高度 */
    height: number;
    ports: Map<string, CachedPortGeometry>;
}

/**
 * 内存几何尺寸缓存池（消除拖拽与框选期间的高频 getBoundingClientRect 同步布局回流）
 */
export class GeometryCache {
    private cache: Map<string, CachedNodeGeometry> = new Map();
    private elemToId: WeakMap<Element, string> = new WeakMap();

    getNodeGeometry(nodeId: string): CachedNodeGeometry | undefined {
        return this.cache.get(nodeId);
    }

    getPortGeometry(nodeId: string, paramName: string): CachedPortGeometry | undefined {
        return this.cache.get(nodeId)?.ports.get(paramName);
    }

    getNodeIdByElement($el: Element): string | undefined {
        return this.elemToId.get($el);
    }

    bindElement(nodeId: string, $node: HTMLElement): void {
        this.elemToId.set($node, nodeId);
    }

    delete(nodeId: string): void {
        this.cache.delete(nodeId);
    }

    clear(): void {
        this.cache.clear();
    }

    /**
     * 测量单个节点的未缩放宽高与所有内部 <v-graph-node-param> 端口偏移并写入缓存
     */
    measureNode(nodeId: string, $node: HTMLElement, currentScale: number): CachedNodeGeometry {
        const safeScale = currentScale > 0 ? currentScale : 1;
        this.elemToId.set($node, nodeId);

        let nodeLeft = 0;
        let nodeTop = 0;
        let scaledWidth = 0;
        let scaledHeight = 0;

        if (typeof $node.getBoundingClientRect === 'function') {
            const rect = $node.getBoundingClientRect();
            nodeLeft = rect.left ?? rect.x ?? 0;
            nodeTop = rect.top ?? rect.y ?? 0;
            scaledWidth = rect.width || 0;
            scaledHeight = rect.height || 0;
        }

        const logicalWidth = scaledWidth / safeScale;
        const logicalHeight = scaledHeight / safeScale;
        const nodeCenterX = nodeLeft + scaledWidth / 2;
        const nodeCenterY = nodeTop + scaledHeight / 2;

        const ports = new Map<string, CachedPortGeometry>();
        if ($node.shadowRoot) {
            const $params = $node.shadowRoot.querySelectorAll('v-graph-node-param');
            for (let i = 0; i < $params.length; i++) {
                const $param = $params[i] as HTMLElement;
                const name = $param.getAttribute('name');
                if (!name) {
                    continue;
                }
                const hidden = $param.hasAttribute('hidden');
                const role = ($param.getAttribute('role') as PathParamRole) || 'all';
                const direction = $param.getAttribute('direction');
                const type = $param.getAttribute('type');

                let offsetX = 0;
                let offsetY = 0;
                if (!hidden && typeof $param.getBoundingClientRect === 'function') {
                    const pRect = $param.getBoundingClientRect();
                    const pLeft = pRect.left ?? pRect.x ?? 0;
                    const pTop = pRect.top ?? pRect.y ?? 0;
                    const pCenterX = pLeft + (pRect.width || 0) / 2;
                    const pCenterY = pTop + (pRect.height || 0) / 2;
                    offsetX = (pCenterX - nodeCenterX) / safeScale;
                    offsetY = (pCenterY - nodeCenterY) / safeScale;
                }

                ports.set(name, {
                    name,
                    direction,
                    type,
                    role,
                    hidden,
                    x: offsetX,
                    y: offsetY,
                });
            }
        }

        const entry: CachedNodeGeometry = {
            width: logicalWidth,
            height: logicalHeight,
            ports,
        };
        this.cache.set(nodeId, entry);
        return entry;
    }
}
