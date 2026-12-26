'use strict';

import type {
    DetailChangeFold,
    DropPosition,
    FoldChangedDetail,
    ItemDropDetail,
    ItemMouseEventDetail,
    SelectionChangedDetail,
    SelectionMode,
    TreeItem,
    TreeItemRenderData,
} from './interface';

import type {
    TreeItemElement,
} from './element-item';

import {
    BaseElement,
    registerElement,
    style,
} from '@itharbors/ui-core';

import {
    buildIdMap,
    buildVisibleList,
    convertTreeToList,
    isDescendantOrSelf,
    normalizeFilter,
} from './utils';

const MAX_PHYSICAL_SCROLL_HEIGHT = 1000000;
const DEFAULT_LINE_HEIGHT = 24;
const DEFAULT_OVERSCAN = 4;

const HTML = /*html*/`
<slot content="content"></slot>
<section class="content" part="base"></section>
`;

const STYLE = /*css*/`
${style.solid}
:host {
    display: block;
    border: 1px solid var(--ui-color-border, #d9d9d9);
    box-sizing: border-box;
    overflow: auto;
    border-radius: var(--ui-radius, calc(var(--ui-size-radius, 4) * 1px));
    background-color: var(--ui-color-surface, #ffffff);
    color: var(--ui-color-text, #262626);
    font-size: var(--ui-font-size, calc(var(--ui-size-font, 12) * 1px));
    position: relative;
}
:host(:focus) {
    outline: none;
}
:host(:focus-visible) {
    outline: 1px solid var(--ui-color-primary, #1677ff);
    outline-offset: -1px;
}
[hidden] {
    display: none !important;
}
:host > section,
section.content {
    border: none;
    outline: none;
    background: none;
    padding: 0;
    margin: 0;
    line-height: var(--item-element-height, 24px);
    overflow: hidden;
    position: relative;
}
v-tree-item {
    line-height: var(--item-element-height, 24px);
    height: var(--item-element-height, 24px);
    transform: translateY(calc(var(--item-offset-line, 0) * var(--item-offset, 24px)));
    will-change: transform;
}
slot {
    display: none;
}
`;

export class TreeElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['selection-mode', 'draggable-items', 'line-height'];
    }

    get HTMLTemplate() {
        return HTML;
    }

    get HTMLStyle() {
        return STYLE;
    }

    get defaultData(): {
        lineHeight: number;
        overscan: number;
        lineOffset: number;
        offsetLine: number;
        maxDisplayLine: number;
        list: TreeItemRenderData[];
        cacheList: TreeItemRenderData[];
    } {
        return {
            lineHeight: DEFAULT_LINE_HEIGHT,
            overscan: DEFAULT_OVERSCAN,
            lineOffset: DEFAULT_LINE_HEIGHT,
            offsetLine: 0,
            maxDisplayLine: 0,
            list: [],
            cacheList: [],
        };
    }

    private itemArray: TreeItemElement[] = [];
    private $section!: HTMLElement;

    private idMap: Map<string, TreeItemRenderData> = new Map();
    private filterFn: ((item: TreeItem) => boolean) | null = null;

    private selectedIds: Set<string> = new Set();
    private anchorId: string | null = null;
    private focusedId: string | null = null;

    private dragSourceIds: string[] = [];
    private dropTargetId: string | null = null;
    private dropPosition: DropPosition | null = null;

    private get selectionMode(): SelectionMode {
        const raw = this.getAttribute('selection-mode');
        if (raw === 'multiple' || raw === 'none') {
            return raw;
        }
        return 'single';
    }

    private get isDraggableItems(): boolean {
        return this.hasAttribute('draggable-items') && this.getAttribute('draggable-items') !== 'false';
    }

    private resolveItemFromEventTarget(target: EventTarget | null): TreeItemElement | null {
        let cur: any = target;
        while (cur && cur !== this.$section && cur !== this.shadowRoot && cur !== this) {
            if (cur.tagName && String(cur.tagName).toLowerCase() === 'v-tree-item') {
                return cur as TreeItemElement;
            }
            cur = cur.parentNode || cur.host || null;
        }
        return null;
    }

    private computePoolTargetSize(): number {
        const maxDisplayLine = this.getProperty('maxDisplayLine');
        const overscan = this.getProperty('overscan');
        return Math.max(overscan, maxDisplayLine + overscan);
    }

    private syncDOMPool(targetPoolSize: number): void {
        if (!this.$section) {
            return;
        }
        const $template = this.querySelector('v-tree-item');
        while (this.itemArray.length < targetPoolSize) {
            const $item = $template
                ? ($template.cloneNode(true) as TreeItemElement)
                : (document.createElement('v-tree-item') as TreeItemElement);
            this.itemArray.push($item);
            this.$section.appendChild($item);
        }
        while (this.itemArray.length > targetPoolSize) {
            const elem = this.itemArray.pop();
            elem?.remove();
        }
    }

    private computeScrollMetrics(listLength: number, lineHeight: number, poolSize: number) {
        const totalHeight = Math.max(0, lineHeight * listLength);
        const poolHeight = poolSize * lineHeight;

        if (totalHeight <= MAX_PHYSICAL_SCROLL_HEIGHT) {
            return {
                compressed: false,
                totalHeight,
                physicalHeight: totalHeight,
                lineOffset: lineHeight,
            };
        }

        const denom = totalHeight - poolHeight;
        const lineOffset =
            denom > 0
                ? ((MAX_PHYSICAL_SCROLL_HEIGHT - poolHeight) / denom) * lineHeight
                : lineHeight;

        return {
            compressed: true,
            totalHeight,
            physicalHeight: MAX_PHYSICAL_SCROLL_HEIGHT,
            lineOffset,
        };
    }

    private computeOffsetLineFromScrollTop(scrollTop: number): number {
        const lineHeight = this.getProperty('lineHeight') || DEFAULT_LINE_HEIGHT;
        const list = this.getProperty('list');
        const poolSize = Math.max(this.itemArray.length, this.computePoolTargetSize());
        const maxOffset = Math.max(0, list.length - poolSize);
        if (maxOffset === 0 || lineHeight <= 0) {
            return 0;
        }

        const totalHeight = lineHeight * list.length;
        if (totalHeight <= MAX_PHYSICAL_SCROLL_HEIGHT) {
            return Math.max(0, Math.min(Math.floor(scrollTop / lineHeight), maxOffset));
        }

        const viewportHeight = this.getViewportHeight();
        const scrollHeight = this.scrollHeight || MAX_PHYSICAL_SCROLL_HEIGHT;
        const scrollable = scrollHeight - viewportHeight;
        if (scrollable <= 0) {
            return 0;
        }
        const ratio = Math.max(0, Math.min(1, scrollTop / scrollable));
        return Math.max(0, Math.min(Math.round(maxOffset * ratio), maxOffset));
    }

    private getViewportHeight(): number {
        if (typeof this.clientHeight === 'number' && this.clientHeight > 0) {
            return this.clientHeight;
        }
        if (typeof this.getBoundingClientRect === 'function') {
            const rect = this.getBoundingClientRect();
            if (rect && rect.height > 0) {
                return rect.height;
            }
        }
        return 0;
    }

    /**
     * 更新可视区行数（由首次挂载与 ResizeObserver 驱动）
     */
    private updateMaxDisplayLine(): void {
        const viewportHeight = this.getViewportHeight();
        const lineHeight = this.getProperty('lineHeight') || DEFAULT_LINE_HEIGHT;
        const lines = lineHeight > 0 ? Math.ceil(viewportHeight / lineHeight) : 0;
        this.setProperty('maxDisplayLine', Math.max(0, lines));
    }

    /**
     * 重新按过滤与折叠条件计算可见列表 list
     */
    private updateList(): void {
        const cacheList = this.getProperty('cacheList');
        const visible = buildVisibleList(cacheList, this.idMap, this.filterFn);
        this.setProperty('list', visible);
    }

    private emitSelectionChanged(): void {
        this.dispatch<SelectionChangedDetail>('selection-changed', {
            detail: {
                selectedIds: this.getSelectedIds(),
                selectedItems: this.getSelectedItems(),
            },
        });
    }

    private applyUserFoldChange(target: TreeItemRenderData, nextFold: boolean): void {
        if (!target.arrow || target.fold === nextFold) {
            return;
        }
        target.fold = nextFold;
        if (target.data && typeof target.data === 'object') {
            target.data.fold = nextFold;
        }
        this.updateList();
        this.requestRender();
        this.dispatch<FoldChangedDetail>('fold-changed', {
            detail: {
                id: target.id,
                item: target.data,
                fold: nextFold,
            },
        });
    }

    private handleItemClick($item: TreeItemElement, event: MouseEvent): void {
        const renderData = $item.getProperty('data');
        if (!renderData || !renderData.id || renderData.disabled) {
            return;
        }

        this.focusedId = renderData.id;
        const mode = this.selectionMode;

        if (mode !== 'none') {
            const prevIds = this.getSelectedIds();

            if (mode === 'single') {
                this.selectedIds.clear();
                this.selectedIds.add(renderData.id);
                this.anchorId = renderData.id;
            } else if (mode === 'multiple') {
                const list = this.getProperty('list');
                if (event.shiftKey && this.anchorId) {
                    const anchorIdx = list.findIndex((item) => item.id === this.anchorId);
                    const targetIdx = list.findIndex((item) => item.id === renderData.id);
                    if (anchorIdx !== -1 && targetIdx !== -1) {
                        if (!event.ctrlKey && !event.metaKey) {
                            this.selectedIds.clear();
                        }
                        const start = Math.min(anchorIdx, targetIdx);
                        const end = Math.max(anchorIdx, targetIdx);
                        for (let i = start; i <= end; i++) {
                            if (!list[i].disabled) {
                                this.selectedIds.add(list[i].id);
                            }
                        }
                    } else {
                        this.selectedIds.clear();
                        this.selectedIds.add(renderData.id);
                        this.anchorId = renderData.id;
                    }
                } else if (event.ctrlKey || event.metaKey) {
                    if (this.selectedIds.has(renderData.id)) {
                        this.selectedIds.delete(renderData.id);
                    } else {
                        this.selectedIds.add(renderData.id);
                    }
                    this.anchorId = renderData.id;
                } else {
                    this.selectedIds.clear();
                    this.selectedIds.add(renderData.id);
                    this.anchorId = renderData.id;
                }
            }

            const nextIds = this.getSelectedIds();
            const changed =
                prevIds.length !== nextIds.length ||
                prevIds.some((id, idx) => id !== nextIds[idx]);
            if (changed) {
                this.emitSelectionChanged();
            }
        }

        this.requestRender();

        this.dispatch<ItemMouseEventDetail>('item-click', {
            detail: {
                id: renderData.id,
                item: renderData.data,
                renderData,
                originalEvent: event,
            },
        });
    }

    private handleItemDblClick($item: TreeItemElement, event: MouseEvent): void {
        const renderData = $item.getProperty('data');
        if (!renderData || !renderData.id || renderData.disabled) {
            return;
        }

        const notCancelled = this.dispatch<ItemMouseEventDetail>('item-dblclick', {
            detail: {
                id: renderData.id,
                item: renderData.data,
                renderData,
                originalEvent: event,
            },
        });

        if (notCancelled && renderData.arrow) {
            this.applyUserFoldChange(renderData, !renderData.fold);
        }
    }

    private handleItemContextMenu($item: TreeItemElement, event: MouseEvent): void {
        const renderData = $item.getProperty('data');
        if (!renderData || !renderData.id || renderData.disabled) {
            return;
        }

        this.dispatch<ItemMouseEventDetail>('item-contextmenu', {
            detail: {
                id: renderData.id,
                item: renderData.data,
                renderData,
                originalEvent: event,
            },
        });
    }

    private findSelectableIndex(list: TreeItemRenderData[], startIndex: number, step: 1 | -1): number {
        let i = startIndex;
        while (i >= 0 && i < list.length) {
            if (!list[i].disabled) {
                return i;
            }
            i += step;
        }
        return -1;
    }

    private ensureVisibleIndexInViewport(targetIndex: number): void {
        const list = this.getProperty('list');
        if (targetIndex < 0 || targetIndex >= list.length) {
            return;
        }
        const lineHeight = this.getProperty('lineHeight') || DEFAULT_LINE_HEIGHT;
        const viewportH = this.getViewportHeight() || lineHeight * Math.max(1, this.getProperty('maxDisplayLine') || 1);
        const totalHeight = list.length * lineHeight;

        let nextScrollTop = this.scrollTop || 0;
        if (totalHeight <= MAX_PHYSICAL_SCROLL_HEIGHT) {
            const itemTop = targetIndex * lineHeight;
            const itemBottom = itemTop + lineHeight;
            if (itemTop < nextScrollTop) {
                nextScrollTop = itemTop;
            } else if (itemBottom > nextScrollTop + viewportH) {
                nextScrollTop = Math.max(0, itemBottom - viewportH);
            }
        } else {
            const scrollable = Math.max(0, MAX_PHYSICAL_SCROLL_HEIGHT - viewportH);
            const ratio = list.length > 1 ? targetIndex / (list.length - 1) : 0;
            nextScrollTop = Math.round(ratio * scrollable);
        }

        if (nextScrollTop !== (this.scrollTop || 0)) {
            this.scrollTop = nextScrollTop;
        }
        this.setProperty('offsetLine', this.computeOffsetLineFromScrollTop(nextScrollTop));
    }

    private handleKeyDown(event: KeyboardEvent): void {
        const list = this.getProperty('list');
        if (list.length === 0) {
            return;
        }

        let curIdx = this.focusedId ? list.findIndex((item) => item.id === this.focusedId) : -1;
        if (curIdx === -1 && this.selectedIds.size > 0) {
            const firstSelected = this.selectedIds.values().next().value;
            curIdx = list.findIndex((item) => item.id === firstSelected);
        }

        switch (event.key) {
            case 'ArrowDown': {
                event.preventDefault();
                const nextIdx = this.findSelectableIndex(list, curIdx + 1, 1);
                if (nextIdx !== -1) {
                    this.focusedId = list[nextIdx].id;
                    this.ensureVisibleIndexInViewport(nextIdx);
                    this.requestRender();
                }
                break;
            }
            case 'ArrowUp': {
                event.preventDefault();
                const start = curIdx === -1 ? list.length - 1 : curIdx - 1;
                const prevIdx = this.findSelectableIndex(list, start, -1);
                if (prevIdx !== -1) {
                    this.focusedId = list[prevIdx].id;
                    this.ensureVisibleIndexInViewport(prevIdx);
                    this.requestRender();
                }
                break;
            }
            case 'Home': {
                event.preventDefault();
                const firstIdx = this.findSelectableIndex(list, 0, 1);
                if (firstIdx !== -1) {
                    this.focusedId = list[firstIdx].id;
                    this.ensureVisibleIndexInViewport(firstIdx);
                    this.requestRender();
                }
                break;
            }
            case 'End': {
                event.preventDefault();
                const lastIdx = this.findSelectableIndex(list, list.length - 1, -1);
                if (lastIdx !== -1) {
                    this.focusedId = list[lastIdx].id;
                    this.ensureVisibleIndexInViewport(lastIdx);
                    this.requestRender();
                }
                break;
            }
            case 'ArrowRight': {
                if (curIdx === -1) {
                    return;
                }
                event.preventDefault();
                const cur = list[curIdx];
                if (cur.disabled) {
                    return;
                }
                if (cur.arrow && cur.fold) {
                    this.applyUserFoldChange(cur, false);
                } else if (cur.arrow && !cur.fold) {
                    const nextItem = list[curIdx + 1];
                    if (nextItem && nextItem.parentId === cur.id) {
                        const childIdx = this.findSelectableIndex(list, curIdx + 1, 1);
                        if (childIdx !== -1 && list[childIdx].tab > cur.tab) {
                            this.focusedId = list[childIdx].id;
                            this.ensureVisibleIndexInViewport(childIdx);
                            this.requestRender();
                        }
                    }
                }
                break;
            }
            case 'ArrowLeft': {
                if (curIdx === -1) {
                    return;
                }
                event.preventDefault();
                const cur = list[curIdx];
                if (cur.disabled) {
                    return;
                }
                if (cur.arrow && !cur.fold && !this.filterFn) {
                    this.applyUserFoldChange(cur, true);
                } else if (cur.parentId !== null) {
                    const parentIdx = list.findIndex((item) => item.id === cur.parentId);
                    if (parentIdx !== -1) {
                        this.focusedId = list[parentIdx].id;
                        this.ensureVisibleIndexInViewport(parentIdx);
                        this.requestRender();
                    }
                }
                break;
            }
            case 'Enter':
            case ' ': {
                if (curIdx === -1) {
                    return;
                }
                event.preventDefault();
                const cur = list[curIdx];
                const mode = this.selectionMode;
                if (cur.disabled || mode === 'none') {
                    return;
                }

                const prevIds = this.getSelectedIds();
                if (mode === 'single') {
                    this.selectedIds.clear();
                    this.selectedIds.add(cur.id);
                    this.anchorId = cur.id;
                } else if (mode === 'multiple') {
                    if (event.key === ' ') {
                        if (this.selectedIds.has(cur.id)) {
                            this.selectedIds.delete(cur.id);
                        } else {
                            this.selectedIds.add(cur.id);
                        }
                        this.anchorId = cur.id;
                    } else {
                        this.selectedIds.clear();
                        this.selectedIds.add(cur.id);
                        this.anchorId = cur.id;
                    }
                }

                const nextIds = this.getSelectedIds();
                const changed =
                    prevIds.length !== nextIds.length ||
                    prevIds.some((id, idx) => id !== nextIds[idx]);
                if (changed) {
                    this.emitSelectionChanged();
                }
                this.requestRender();
                break;
            }
        }
    }

    private clearDropIndicators(): void {
        const hadDrop = this.dropTargetId !== null || this.dropPosition !== null;
        this.dropTargetId = null;
        this.dropPosition = null;
        if (hadDrop) {
            for (const $item of this.itemArray) {
                $item.removeAttribute('drop-position');
            }
        }
    }

    private bindDragEvents(): void {
        this.$section.addEventListener('dragstart', (event: DragEvent) => {
            const $item = this.resolveItemFromEventTarget(event.target);
            const rowData = $item?.getProperty('data');
            if (!this.isDraggableItems || !$item || !rowData || !rowData.id || rowData.disabled) {
                event.preventDefault();
                return;
            }

            if (this.selectedIds.has(rowData.id)) {
                this.dragSourceIds = Array.from(this.selectedIds).filter(
                    (id) => !this.idMap.get(id)?.disabled,
                );
            } else {
                this.dragSourceIds = [rowData.id];
            }

            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                try {
                    event.dataTransfer.setData('text/plain', JSON.stringify(this.dragSourceIds));
                } catch {
                    // ignore synthetic DragEvent without full DataTransfer
                }
            }
        });

        this.$section.addEventListener('dragover', (event: DragEvent) => {
            if (!this.isDraggableItems || this.dragSourceIds.length === 0) {
                return;
            }
            const $item = this.resolveItemFromEventTarget(event.target);
            const rowData = $item?.getProperty('data');
            if (!$item || !rowData || !rowData.id || rowData.disabled) {
                this.clearDropIndicators();
                return;
            }

            // 拦截拖到自身或自身子孙节点
            const invalidTarget = this.dragSourceIds.some((srcId) =>
                isDescendantOrSelf(srcId, rowData.id, this.idMap),
            );
            if (invalidTarget) {
                this.clearDropIndicators();
                return;
            }

            let ratio = 0.5;
            if (typeof $item.getBoundingClientRect === 'function') {
                const rect = $item.getBoundingClientRect();
                if (rect && rect.height > 0 && typeof event.clientY === 'number') {
                    ratio = (event.clientY - rect.top) / rect.height;
                }
            }

            const position: DropPosition =
                ratio < 0.25 ? 'before' : ratio > 0.75 ? 'after' : 'inside';

            event.preventDefault();
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = 'move';
            }

            if (this.dropTargetId !== rowData.id || this.dropPosition !== position) {
                this.dropTargetId = rowData.id;
                this.dropPosition = position;
                for (const pooledItem of this.itemArray) {
                    const d = pooledItem.getProperty('data');
                    if (d && d.id === rowData.id) {
                        pooledItem.setAttribute('drop-position', position);
                    } else {
                        pooledItem.removeAttribute('drop-position');
                    }
                }
            }
        });

        this.$section.addEventListener('dragleave', (event: DragEvent) => {
            if (event.target === this.$section) {
                this.clearDropIndicators();
            }
        });

        this.$section.addEventListener('drop', (event: DragEvent) => {
            if (
                !this.isDraggableItems ||
                this.dragSourceIds.length === 0 ||
                !this.dropTargetId ||
                !this.dropPosition
            ) {
                this.dragSourceIds = [];
                this.clearDropIndicators();
                return;
            }

            const sourceIds = [...this.dragSourceIds];
            const targetId = this.dropTargetId;
            const position = this.dropPosition;

            this.dragSourceIds = [];
            this.clearDropIndicators();

            if (sourceIds.some((srcId) => isDescendantOrSelf(srcId, targetId, this.idMap))) {
                return;
            }

            event.preventDefault();
            this.dispatch<ItemDropDetail>('item-drop', {
                detail: {
                    sourceIds,
                    targetId,
                    position,
                    originalEvent: event,
                },
            });
        });

        this.$section.addEventListener('dragend', () => {
            this.dragSourceIds = [];
            this.clearDropIndicators();
        });
    }

    private bindEvent(): void {
        this.addEventListener('scroll', (event) => {
            event.stopPropagation();
            const nextOffset = this.computeOffsetLineFromScrollTop(this.scrollTop || 0);
            this.setProperty('offsetLine', nextOffset);
        });

        this.addEventListener('keydown', (event) => {
            this.handleKeyDown(event as KeyboardEvent);
        });

        this.$section.addEventListener('click', (event) => {
            const $item = this.resolveItemFromEventTarget(event.target);
            if ($item) {
                this.handleItemClick($item, event as MouseEvent);
            }
        });

        this.$section.addEventListener('dblclick', (event) => {
            const $item = this.resolveItemFromEventTarget(event.target);
            if ($item) {
                this.handleItemDblClick($item, event as MouseEvent);
            }
        });

        this.$section.addEventListener('contextmenu', (event) => {
            const $item = this.resolveItemFromEventTarget(event.target);
            if ($item) {
                this.handleItemContextMenu($item, event as MouseEvent);
            }
        });

        this.shadowRoot.addEventListener('change-fold', (event) => {
            const cEvent = event as CustomEvent<DetailChangeFold>;
            const renderData = cEvent.detail.elem.getProperty('data');
            if (renderData && renderData.id) {
                this.applyUserFoldChange(renderData, cEvent.detail.fold);
            }
        });

        this.bindDragEvents();

        this.data.addAttributeListener('line-height', (val) => {
            const parsed = Number(val);
            if (Number.isFinite(parsed) && parsed > 0) {
                this.setProperty('lineHeight', parsed);
                this.updateMaxDisplayLine();
            } else {
                this.setProperty('lineHeight', DEFAULT_LINE_HEIGHT);
                this.updateMaxDisplayLine();
            }
        });

        this.data.addAttributeListener('selection-mode', (mode) => {
            if (mode === 'none' && this.selectedIds.size > 0) {
                this.selectedIds.clear();
                this.anchorId = null;
            } else if (mode === 'single' && this.selectedIds.size > 1) {
                const first = this.selectedIds.values().next().value as string;
                this.selectedIds.clear();
                if (first !== undefined) {
                    this.selectedIds.add(first);
                }
            }
            this.requestRender();
        });

        this.data.addAttributeListener('draggable-items', () => {
            this.requestRender();
        });
    }

    /**
     * 默认行 DOM 更新函数（默认使用 textContent 防止 XSS；可通过 registerUpdateItem 自定义替换）
     */
    private updateItem($item: TreeItemElement, data: TreeItemRenderData): void {
        const root = $item.root || $item.shadowRoot;
        if (!root) {
            return;
        }
        const $name = root.querySelector('[ref=name]');
        const $arrow = root.querySelector('[ref=arrow]');

        if ($name) {
            $name.textContent = String(data.name ?? '');
        }

        if ($item.style && typeof $item.style.setProperty === 'function') {
            $item.style.setProperty('--item-tab', String(data.tab));
        } else {
            $item.setAttribute('style', `--item-tab: ${data.tab}`);
        }

        if ($arrow) {
            if (data.fold) {
                $arrow.setAttribute('fold', '');
            } else {
                $arrow.removeAttribute('fold');
            }
            if (data.arrow) {
                $arrow.removeAttribute('hidden');
            } else {
                $arrow.setAttribute('hidden', '');
            }
        }
    }

    protected onInit(): void {
        if (!this.hasAttribute('role')) {
            this.setAttribute('role', 'tree');
        }
        if (!this.hasAttribute('tabindex')) {
            this.setAttribute('tabindex', '0');
        }

        this.$section = this.shadowRoot.querySelector('section.content')! as HTMLElement;
        this.bindEvent();
    }

    protected onMounted(): void {
        this.updateMaxDisplayLine();
        this.requestRender();

        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(() => {
                this.updateMaxDisplayLine();
            });
            observer.observe(this);
            this.addDisposer(() => observer.disconnect());
        }
    }

    protected onRender(): void {
        if (!this.$section) {
            return;
        }

        const lineHeight = this.getProperty('lineHeight') || DEFAULT_LINE_HEIGHT;
        const list = this.getProperty('list');
        const targetPoolSize = this.computePoolTargetSize();

        this.syncDOMPool(targetPoolSize);

        const poolSize = this.itemArray.length;
        const metrics = this.computeScrollMetrics(list.length, lineHeight, poolSize);
        const maxOffset = Math.max(0, list.length - poolSize);
        let offsetLine = this.getProperty('offsetLine');
        if (offsetLine > maxOffset) {
            offsetLine = maxOffset;
            this.data.stash.offsetLine = offsetLine;
        } else if (offsetLine < 0) {
            offsetLine = 0;
            this.data.stash.offsetLine = 0;
        }
        this.data.stash.lineOffset = metrics.lineOffset;

        this.$section.setAttribute(
            'style',
            `--item-element-height: ${lineHeight}px; --item-offset: ${metrics.lineOffset}px; --item-offset-line: ${offsetLine}; height: ${metrics.physicalHeight}px;`,
        );

        const draggable = this.isDraggableItems;

        for (let index = 0; index < poolSize; index++) {
            const $item = this.itemArray[index];
            const rowData = list[offsetLine + index];

            if (!rowData) {
                $item.setAttribute('hidden', '');
                $item.removeAttribute('data-item-id');
                $item.removeAttribute('selected');
                $item.removeAttribute('focused');
                $item.removeAttribute('disabled');
                $item.removeAttribute('draggable');
                $item.removeAttribute('drop-position');
                continue;
            }

            $item.removeAttribute('hidden');
            $item.setAttribute('data-item-id', rowData.id);
            $item.setAttribute('role', 'treeitem');
            $item.setAttribute('aria-level', String(rowData.tab + 1));

            const isSelected = this.selectedIds.has(rowData.id);
            $item.setAttribute('aria-selected', isSelected ? 'true' : 'false');
            if (isSelected) {
                $item.setAttribute('selected', '');
            } else {
                $item.removeAttribute('selected');
            }

            if (rowData.arrow) {
                $item.setAttribute('aria-expanded', rowData.fold ? 'false' : 'true');
            } else {
                $item.removeAttribute('aria-expanded');
            }

            if (rowData.disabled) {
                $item.setAttribute('disabled', '');
                $item.setAttribute('aria-disabled', 'true');
            } else {
                $item.removeAttribute('disabled');
                $item.removeAttribute('aria-disabled');
            }

            if (this.focusedId === rowData.id) {
                $item.setAttribute('focused', '');
            } else {
                $item.removeAttribute('focused');
            }

            if (draggable && !rowData.disabled) {
                $item.setAttribute('draggable', 'true');
            } else {
                $item.removeAttribute('draggable');
            }

            if (this.dropTargetId === rowData.id && this.dropPosition) {
                $item.setAttribute('drop-position', this.dropPosition);
            } else {
                $item.removeAttribute('drop-position');
            }

            $item.data.stash.data = rowData;
            this.updateItem($item, rowData);
        }
    }

    /**
     * 设置嵌套树数据，重建扁平缓存并刷新视图
     */
    public setTreeData<T = any>(tree: TreeItem<T>[]): void {
        const cacheList = convertTreeToList(tree);
        this.idMap = buildIdMap(cacheList);

        for (const id of Array.from(this.selectedIds)) {
            if (!this.idMap.has(id)) {
                this.selectedIds.delete(id);
            }
        }
        if (this.anchorId && !this.idMap.has(this.anchorId)) {
            this.anchorId = null;
        }
        if (this.focusedId && !this.idMap.has(this.focusedId)) {
            this.focusedId = null;
        }

        this.setProperty('cacheList', cacheList);
        this.updateList();
    }

    /**
     * 获取当前所有已选中节点的 ID 列表
     */
    public getSelectedIds(): string[] {
        return Array.from(this.selectedIds);
    }

    /**
     * 获取当前所有已选中的原始业务节点对象列表
     */
    public getSelectedItems<T = any>(): TreeItem<T>[] {
        const items: TreeItem<T>[] = [];
        for (const id of this.selectedIds) {
            const node = this.idMap.get(id);
            if (node) {
                items.push(node.data as TreeItem<T>);
            }
        }
        return items;
    }

    /**
     * 编程式设置选中节点 ID（自动过滤不存在的 ID）
     */
    public setSelectedIds(ids: string[]): void {
        this.selectedIds.clear();
        if (Array.isArray(ids)) {
            const mode = this.selectionMode;
            if (mode !== 'none') {
                for (const id of ids) {
                    if (this.idMap.has(id)) {
                        this.selectedIds.add(id);
                        if (mode === 'single') {
                            break;
                        }
                    }
                }
            }
        }
        const current = this.getSelectedIds();
        this.anchorId = current.length > 0 ? current[current.length - 1] : null;
        this.requestRender();
    }

    /**
     * 清空所有选中状态
     */
    public clearSelection(): void {
        if (this.selectedIds.size === 0) {
            return;
        }
        this.selectedIds.clear();
        this.anchorId = null;
        this.requestRender();
    }

    /**
     * 折叠或展开指定节点（未传 fold 则取反）
     */
    public toggleFold(id: string, fold?: boolean): void {
        const target = this.idMap.get(id);
        if (!target) {
            return;
        }
        const nextFold = typeof fold === 'boolean' ? fold : !target.fold;
        if (target.fold === nextFold) {
            return;
        }
        target.fold = nextFold;
        if (target.data && typeof target.data === 'object') {
            target.data.fold = nextFold;
        }
        this.updateList();
    }

    /**
     * 自动展开目标节点的所有祖先节点（返回目标是否存在）
     */
    public expandTo(id: string): boolean {
        const target = this.idMap.get(id);
        if (!target) {
            return false;
        }
        let changed = false;
        let pid = target.parentId;
        while (pid !== null) {
            const parent = this.idMap.get(pid);
            if (!parent) {
                break;
            }
            if (parent.fold) {
                parent.fold = false;
                if (parent.data && typeof parent.data === 'object') {
                    parent.data.fold = false;
                }
                changed = true;
            }
            pid = parent.parentId;
        }
        if (changed) {
            this.updateList();
        }
        return true;
    }

    /**
     * 自动展开祖先并将目标节点滚动至可视区域内
     */
    public scrollToItem(id: string): boolean {
        // A filtered-out target cannot be scrolled to. Avoid mutating its ancestors on failure.
        if (this.filterFn && !this.getProperty('list').some(item => item.id === id)) return false;
        if (!this.expandTo(id)) {
            return false;
        }
        const list = this.getProperty('list');
        const idx = list.findIndex((item) => item.id === id);
        if (idx === -1) {
            return false;
        }
        this.ensureVisibleIndexInViewport(idx);
        this.requestRender();
        return true;
    }

    /**
     * 按关键字（大小写不敏感匹配 name）或谓词函数过滤树，传 null 或空串恢复全量
     */
    public setFilter<T = any>(filter: string | ((item: TreeItem<T>) => boolean) | null): void {
        this.filterFn = normalizeFilter(filter as string | ((item: TreeItem) => boolean) | null);
        this.scrollTop = 0;
        this.setProperty('offsetLine', 0);
        this.updateList();
    }

    /**
     * 注册自定义行 DOM 更新函数
     */
    public registerUpdateItem(func: ($item: TreeItemElement, data: TreeItemRenderData) => void): void {
        this.updateItem = func;
        this.requestRender();
    }
}

registerElement('tree', TreeElement);
