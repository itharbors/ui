'use strict';

import type { TreeItemElement } from './element-item';

export type SelectionMode = 'single' | 'multiple' | 'none';
export type DropPosition = 'before' | 'inside' | 'after';

/**
 * 外部输入节点结构
 */
export interface TreeItem<T = any> {
    /** 节点唯一标识；若省略，扁平化时按树路径自动生成稳定 id（如 "0/2/1"） */
    id?: string;
    /** 显示文本（默认使用 textContent 安全渲染） */
    name?: string;
    /** 是否折叠子节点（默认 false 即展开） */
    fold?: boolean;
    /** 是否禁用选中与拖拽（默认 false） */
    disabled?: boolean;
    /** 显式指定是否为叶子节点（isLeaf=false 时即使 children 为空也显示箭头，支持懒加载） */
    isLeaf?: boolean;
    /** 业务自定义挂载载荷 */
    details?: T;
    /** 子节点数组 */
    children?: TreeItem<T>[];
}

/**
 * 内部扁平化渲染结构
 */
export interface TreeItemRenderData<T = any> {
    /** 规范化后的唯一节点 ID */
    id: string;
    /** 规范化后的显示文本 */
    name: string;
    /** 当前折叠状态 */
    fold: boolean;
    /** 是否显示折叠箭头（isLeaf === false || Array.isArray(children) 时为 true，isLeaf === true 时强制为 false） */
    arrow: boolean;
    /** 是否禁用 */
    disabled: boolean;
    /** 缩进层级深度（根节点为 0，每层 +1） */
    tab: number;
    /** 父节点 ID（根节点为 null） */
    parentId: string | null;
    /** 在全量 cacheList 中的索引 */
    index: number;
    /** 指向原始输入节点对象的引用 */
    data: TreeItem<T>;
}

export interface DetailChangeFold {
    elem: TreeItemElement;
    fold: boolean;
}

export interface DetailItemDataUpdated<T = any> {
    elem: TreeItemElement;
    data: TreeItemRenderData<T>;
}

/** 外部公开事件 Detail 类型 */
export interface SelectionChangedDetail<T = any> {
    selectedIds: string[];
    selectedItems: TreeItem<T>[];
}

export interface FoldChangedDetail<T = any> {
    id: string;
    item: TreeItem<T>;
    fold: boolean;
}

export interface ItemMouseEventDetail<T = any> {
    id: string;
    item: TreeItem<T>;
    renderData: TreeItemRenderData<T>;
    originalEvent: MouseEvent;
}

export interface ItemDropDetail {
    sourceIds: string[];
    targetId: string;
    position: DropPosition;
    originalEvent: DragEvent;
}
