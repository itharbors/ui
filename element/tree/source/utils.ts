'use strict';

import type { TreeItem, TreeItemRenderData } from './interface';

interface StackFrame<T> {
    items: TreeItem<T>[];
    cursor: number;
    depth: number;
    parentId: string | null;
    pathPrefix: string;
}

/**
 * 将嵌套树形数据扁平化为虚拟滚动缓存列表（迭代式深度优先遍历，避免超深层级爆栈）
 * - 传入非数组返回空数组
 * - 数组内包含非法元素时规范化为空节点对象
 * - 未显式指定 id 时按树路径自动生成稳定唯一 id（如 "0"、"0/2/1"）
 */
export function convertTreeToList<T = any>(treeList: TreeItem<T>[]): TreeItemRenderData<T>[] {
    const list: TreeItemRenderData<T>[] = [];
    if (!Array.isArray(treeList) || treeList.length === 0) {
        return list;
    }

    const usedIds = new Set<string>();
    const stack: StackFrame<T>[] = [
        {
            items: treeList,
            cursor: 0,
            depth: 0,
            parentId: null,
            pathPrefix: '',
        },
    ];

    while (stack.length > 0) {
        const frame = stack[stack.length - 1];
        if (frame.cursor >= frame.items.length) {
            stack.pop();
            continue;
        }

        const idxInSiblings = frame.cursor++;
        const rawItem = frame.items[idxInSiblings];
        const pathId = frame.pathPrefix ? `${frame.pathPrefix}/${idxInSiblings}` : String(idxInSiblings);
        const flatIndex = list.length;

        if (typeof rawItem !== 'object' || rawItem === null) {
            let fallbackId = pathId;
            if (usedIds.has(fallbackId)) {
                fallbackId = `${pathId}#${flatIndex}`;
            }
            usedIds.add(fallbackId);

            list.push({
                id: fallbackId,
                name: '',
                fold: false,
                arrow: false,
                disabled: false,
                tab: frame.depth,
                parentId: frame.parentId,
                index: flatIndex,
                data: {} as TreeItem<T>,
            });
            continue;
        }

        const explicitId =
            rawItem.id !== undefined && rawItem.id !== null && String(rawItem.id) !== ''
                ? String(rawItem.id)
                : pathId;
        let resolvedId = explicitId;
        if (usedIds.has(resolvedId)) {
            resolvedId = `${explicitId}#${flatIndex}`;
        }
        usedIds.add(resolvedId);

        const hasChildrenArray = Array.isArray(rawItem.children);
        const arrow =
            rawItem.isLeaf === true
                ? false
                : rawItem.isLeaf === false || hasChildrenArray;

        const renderItem: TreeItemRenderData<T> = {
            id: resolvedId,
            name: rawItem.name !== undefined && rawItem.name !== null ? String(rawItem.name) : '',
            fold: Boolean(rawItem.fold),
            arrow,
            disabled: Boolean(rawItem.disabled),
            tab: frame.depth,
            parentId: frame.parentId,
            index: flatIndex,
            data: rawItem,
        };
        list.push(renderItem);

        if (hasChildrenArray && rawItem.children!.length > 0) {
            stack.push({
                items: rawItem.children!,
                cursor: 0,
                depth: frame.depth + 1,
                parentId: resolvedId,
                pathPrefix: pathId,
            });
        }
    }

    return list;
}

/**
 * 构建 id -> TreeItemRenderData 的 O(1) 索引表
 */
export function buildIdMap<T = any>(
    cacheList: TreeItemRenderData<T>[],
): Map<string, TreeItemRenderData<T>> {
    const map = new Map<string, TreeItemRenderData<T>>();
    for (let i = 0; i < cacheList.length; i++) {
        map.set(cacheList[i].id, cacheList[i]);
    }
    return map;
}

/**
 * 规范化关键字或谓词函数为统一过滤函数
 */
export function normalizeFilter<T = any>(
    filter: string | ((item: TreeItem<T>) => boolean) | null | undefined,
): ((item: TreeItem<T>) => boolean) | null {
    if (filter === null || filter === undefined) {
        return null;
    }
    if (typeof filter === 'function') {
        return filter;
    }
    const keyword = String(filter);
    if (keyword === '') {
        return null;
    }
    const lowerKeyword = keyword.toLowerCase();
    return (item: TreeItem<T>) => {
        const name = item && item.name !== undefined && item.name !== null ? String(item.name) : '';
        return name.toLowerCase().includes(lowerKeyword);
    };
}

/**
 * 根据过滤条件与折叠状态裁剪全量缓存，生成当前可见行列表
 * - 无过滤时：按 fold 状态跳过被折叠节点的子孙项
 * - 有过滤时：标记所有命中节点并沿 parentId 向上保留完整祖先链（忽略原 fold 状态直接展开命中路径）
 */
export function buildVisibleList<T = any>(
    cacheList: TreeItemRenderData<T>[],
    idMap: Map<string, TreeItemRenderData<T>>,
    filterFn: ((item: TreeItem<T>) => boolean) | null,
): TreeItemRenderData<T>[] {
    if (cacheList.length === 0) {
        return [];
    }

    if (!filterFn) {
        const list: TreeItemRenderData<T>[] = [];
        let foldTab = Infinity;
        for (let i = 0; i < cacheList.length; i++) {
            const item = cacheList[i];
            if (item.tab > foldTab) {
                continue;
            }
            foldTab = item.fold ? item.tab : Infinity;
            list.push(item);
        }
        return list;
    }

    const visibleMask = new Uint8Array(cacheList.length);
    for (let i = 0; i < cacheList.length; i++) {
        const item = cacheList[i];
        if (filterFn(item.data)) {
            visibleMask[i] = 1;
            let pid = item.parentId;
            while (pid !== null) {
                const parent = idMap.get(pid);
                if (!parent || visibleMask[parent.index] === 1) {
                    break;
                }
                visibleMask[parent.index] = 1;
                pid = parent.parentId;
            }
        }
    }

    const result: TreeItemRenderData<T>[] = [];
    for (let i = 0; i < cacheList.length; i++) {
        if (visibleMask[i] === 1) {
            result.push(cacheList[i]);
        }
    }
    return result;
}

/**
 * 判断 targetId 是否为 sourceId 自身或其子孙节点（用于拖拽防环校验）
 */
export function isDescendantOrSelf<T = any>(
    sourceId: string,
    targetId: string,
    idMap: Map<string, TreeItemRenderData<T>>,
): boolean {
    let curId: string | null = targetId;
    while (curId !== null) {
        if (curId === sourceId) {
            return true;
        }
        const node = idMap.get(curId);
        curId = node ? node.parentId : null;
    }
    return false;
}
