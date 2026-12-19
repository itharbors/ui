'use strict';

import type { PathParamRole } from '../interface';

let uuidCounter = 0;

/**
 * 生成图内唯一 ID（时间戳 + 递增序列 + 随机后缀，避免同一毫秒批量创建碰撞）
 */
export function generateUUID(): string {
    uuidCounter = (uuidCounter + 1) % 1000000;
    return `t_${Date.now()}_${uuidCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * 获取一个 param 元素相对 node 几何中心的偏移坐标（DOM 实时测量兜底）
 */
export function getParamElementOffset($node: HTMLElement, selector: string) {
    const $param = $node.shadowRoot?.querySelector(selector);
    if (!$param || $param.hasAttribute('hidden')) {
        return null;
    }
    const nodeBound = $node.getBoundingClientRect();
    const paramBound = $param.getBoundingClientRect();
    const nodeX = nodeBound.x ?? nodeBound.left ?? 0;
    const nodeY = nodeBound.y ?? nodeBound.top ?? 0;
    const paramX = paramBound.x ?? paramBound.left ?? 0;
    const paramY = paramBound.y ?? paramBound.top ?? 0;
    return {
        x: paramBound.width / 2 + paramX - (nodeBound.width / 2 + nodeX),
        y: paramBound.height / 2 + paramY - (nodeBound.height / 2 + nodeY),
        role: ($param.getAttribute('role') as PathParamRole) || 'all',
    };
}

/**
 * 查询指定节点内指定端口的元数据属性
 */
export function queryParamInfo($root: HTMLElement, node: string, param?: string) {
    if (!param) {
        return undefined;
    }
    const $node = $root.shadowRoot?.querySelector(`#nodes > v-graph-node[node-uuid="${node}"]`);
    if (!$node || !$node.shadowRoot) {
        return undefined;
    }
    const $param = $node.shadowRoot.querySelector(`v-graph-node-param[name="${param}"]`);
    if (!$param) {
        return undefined;
    }
    return {
        direction: $param.getAttribute('direction'),
        type: $param.getAttribute('type'),
        name: $param.getAttribute('name'),
        role: $param.getAttribute('role'),
    };
}

/**
 * 基于 requestAnimationFrame 的单帧合并节流包装器（兼容旧调用方）
 */
export function requestAnimtionFrameThrottling<T extends (...args: any[]) => any>(func: T): T {
    let wait: any[] | null = null;
    const schedule =
        typeof requestAnimationFrame === 'function'
            ? requestAnimationFrame
            : (cb: () => void) => queueMicrotask(cb);

    const handle = function (...args: any[]) {
        if (wait) {
            wait = args;
            return;
        }
        wait = args;
        schedule(() => {
            const currentArgs = wait!;
            wait = null;
            func(...currentArgs);
        });
    } as T;

    return handle;
}

/**
 * 纯 JSON 数据结构深拷贝（用于图序列化导入导出快照隔离）
 */
export function clonePlainData<T>(value: T): T {
    if (value === null || typeof value !== 'object') {
        return value;
    }
    if (Array.isArray(value)) {
        return value.map((item) => clonePlainData(item)) as unknown as T;
    }
    const out: Record<string, any> = {};
    for (const key of Object.keys(value as Record<string, any>)) {
        if (key === '__fake') {
            continue;
        }
        out[key] = clonePlainData((value as Record<string, any>)[key]);
    }
    return out as T;
}
