'use strict';

import type {
    SelectNodeDetail,
    MoveNodeDetail,
    InterruptMoveNodeDetail,
    UnselectNodeDetail,
    ClearSelectNodeDetail,
    ConnectNodeDetail,
    InterruptConnectNodeDetail,
} from './event-interface';
import type { GraphElement } from './graph';

import { registerElement, BaseElement } from '@itharbors/ui-core';
import { queryNode } from '../manager';

export type GraphNodeElementData = {
    scale: number;
    graphType: string;
    type: string;
    selected: boolean;
    details: { [key: string]: any };
    position: { x: number; y: number };
    moveStartPoint: { x: number; y: number; pageX: number; pageY: number };
};

export class GraphNodeElement extends BaseElement {
    get HTMLTemplate() {
        return '';
    }

    get HTMLStyle() {
        return '';
    }

    get defaultData(): GraphNodeElementData {
        return {
            scale: 1,
            graphType: '',
            type: '',
            selected: false,
            details: {},
            position: { x: 0, y: 0 },
            moveStartPoint: { x: 0, y: 0, pageX: 0, pageY: 0 },
        };
    }

    private _skinKey = '';
    private _panelInited = false;

    getHost(): Element | undefined {
        const $root = this.getRootNode() as ShadowRoot;
        return $root?.host;
    }

    /**
     * 启动当前节点（或当前已选节点集合）拖拽会话
     */
    startMove(pointerEvent?: PointerEvent | MouseEvent): void {
        const custom = new CustomEvent<MoveNodeDetail>('move-node', {
            bubbles: false,
            cancelable: false,
            detail: {
                node: this,
                pointerEvent,
            },
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 停止节点拖拽会话
     */
    stopMove(): void {
        const custom = new CustomEvent<InterruptMoveNodeDetail>('interrupt-move-node', {
            bubbles: false,
            cancelable: false,
            detail: {},
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 启动或完成交互式连线
     */
    startConnect(
        type: string,
        param?: string,
        paramDirection?: 'input' | 'output',
        details?: { [key: string]: any },
        pointerEvent?: PointerEvent | MouseEvent,
    ): void {
        const uuid = this.data.getAttribute('node-uuid');
        if (!uuid) {
            return;
        }

        const custom = new CustomEvent<ConnectNodeDetail>('connect-node', {
            bubbles: false,
            cancelable: false,
            detail: {
                lineType: type,
                node: uuid,
                param,
                paramDirection,
                details,
                pointerEvent,
            },
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 判断宿主画布是否正处于交互连线状态
     */
    hasConnect(): boolean {
        const $root = this.getRootNode() as ShadowRoot;
        const host = $root?.host as GraphElement | undefined;
        return host ? host.hasConnect() : false;
    }

    /**
     * 中断交互连线动作
     */
    stopConnect(): void {
        const custom = new CustomEvent<InterruptConnectNodeDetail>('interrupt-connect-node', {
            bubbles: false,
            cancelable: false,
            detail: {},
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 请求选中当前节点
     */
    select(option: Omit<SelectNodeDetail, 'target'>): void {
        const custom = new CustomEvent<SelectNodeDetail>('select-node', {
            bubbles: false,
            cancelable: false,
            detail: {
                target: this,
                clearLines: option.clearLines,
                clearNodes: option.clearNodes,
            },
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 请求取消当前节点选中态
     */
    unselect(): void {
        const custom = new CustomEvent<UnselectNodeDetail>('unselect-node', {
            bubbles: false,
            cancelable: false,
            detail: {
                target: this,
            },
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 请求清空画布所有已选节点
     */
    clearOtherSelected(): void {
        const custom = new CustomEvent<ClearSelectNodeDetail>('clear-select-node', {
            bubbles: false,
            cancelable: false,
            detail: {},
        });
        (this.getRootNode() as ShadowRoot).dispatchEvent(custom);
    }

    /**
     * 绑定默认端口参数连线事件（基于 PointerEvent）
     */
    bindDefaultParamEvent(): void {
        const $paramList = this.shadowRoot.querySelectorAll('v-graph-node-param');
        Array.prototype.forEach.call($paramList, ($param: HTMLElement) => {
            $param.addEventListener('pointerdown', (event: PointerEvent) => {
                if (typeof event.button === 'number' && event.button !== 0) {
                    return;
                }
                event.stopPropagation();
                event.preventDefault();

                const name = $param.getAttribute('name');
                if (!name) {
                    return;
                }
                const paramDirection = $param.getAttribute('direction');
                if (paramDirection !== 'input' && paramDirection !== 'output') {
                    return;
                }
                this.startConnect('', name, paramDirection, undefined, event);
            });
        });
    }

    /**
     * 绑定默认左键选中与节点拖拽事件（基于 PointerEvent）
     */
    bindDefaultMoveEvent(): void {
        this.addEventListener('pointerdown', (event: PointerEvent) => {
            if (typeof event.button === 'number' && event.button !== 0) {
                return;
            }
            event.stopPropagation();
            event.preventDefault();

            if (this.hasConnect()) {
                this.startConnect('', undefined, undefined, undefined, event);
                return;
            }

            const additive = Boolean(event.metaKey || event.ctrlKey);
            if (!this.hasAttribute('selected')) {
                this.select({
                    clearLines: !additive,
                    clearNodes: !additive,
                });
            } else if (additive) {
                this.unselect();
                return;
            }
            this.startMove(event);
        });
    }

    private syncSkinIfNeeded(): boolean {
        const type = this.data.getProperty('type');
        if (!type) {
            return false;
        }
        const graphType = this.data.getProperty('graphType') || 'default';
        const nextKey = `${graphType}:${type}`;
        if (this._skinKey === nextKey) {
            return false;
        }
        const panel = queryNode(graphType, type);
        if (panel) {
            this._skinKey = nextKey;
            this._panelInited = false;
            this.applyShadowContent(
                panel.template,
                `:host > * { transform: translate3d(0, 0, 0); }\n${panel.style}`,
                nextKey,
            );
            return true;
        }
        return false;
    }

    /**
     * 由外部注册表热更新时重新挂载皮肤
     */
    public forceReloadSkin(): void {
        this._skinKey = '';
        this._panelInited = false;
        if (this.syncSkinIfNeeded()) {
            const graphType = this.data.getProperty('graphType') || 'default';
            const type = this.data.getProperty('type');
            const details = this.data.getProperty('details');
            const panel = queryNode(graphType, type);
            panel.onInit.call(this, details);
            this._panelInited = true;
            panel.onUpdate.call(this, details);
        }
    }

    protected onInit(): void {
        this.data.addPropertyListener('type', () => {
            const changed = this.syncSkinIfNeeded();
            if (changed && this._panelInited) {
                this.onUpdate();
            }
        });

        this.data.addPropertyListener('graphType', () => {
            if (this.data.getProperty('type')) {
                this.syncSkinIfNeeded();
            }
        });

        this.data.addPropertyListener('details', (details) => {
            const type = this.data.getProperty('type');
            if (!type) {
                return;
            }
            this.syncSkinIfNeeded();
            const graphType = this.data.getProperty('graphType') || 'default';
            const panel = queryNode(graphType, type);
            if (!this._panelInited) {
                this._panelInited = true;
                panel.onInit.call(this, details);
            }
            panel.onUpdate.call(this, details);
        });

        this.data.addPropertyListener('position', (position) => {
            if (this.style && typeof this.style.setProperty === 'function') {
                this.style.setProperty('--offset-x', `${position.x}px`);
                this.style.setProperty('--offset-y', `${position.y}px`);
            } else {
                this.setAttribute('style', `--offset-x: ${position.x}px; --offset-y: ${position.y}px;`);
            }
        });

        this.data.addPropertyListener('selected', (selected) => {
            if (selected) {
                this.setAttribute('selected', '');
            } else {
                this.removeAttribute('selected');
            }
        });
    }

    onUpdate(): void {
        const type = this.data.getProperty('type');
        if (!type) {
            return;
        }
        const graphType = this.data.getProperty('graphType') || 'default';
        const details = this.data.getProperty('details');
        const panel = queryNode(graphType, type);
        panel.onUpdate.call(this, details);
    }
}

registerElement('graph-node', GraphNodeElement);
