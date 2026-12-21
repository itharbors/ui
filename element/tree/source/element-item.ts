'use strict';

import type {
    TreeItemRenderData,
    DetailChangeFold,
} from './interface';

import {
    BaseElement,
    registerElement,
    style,
} from '@itharbors/ui-core';

const HTML = /*html*/`
<slot></slot>
<section class="row">
    <span ref="tab"></span>
    <span ref="arrow"></span>
    <span ref="name"></span>
</section>
`;

const STYLE = /*css*/`
${style.solid}
:host {
    display: block;
    box-sizing: border-box;
    height: var(--item-element-height, 24px);
    line-height: var(--item-element-height, 24px);
    color: var(--ui-color-text, #262626);
    cursor: pointer;
    user-select: none;
    position: relative;
}
:host([hidden]) {
    display: none !important;
}
:host(:not([disabled]):hover) {
    background-color: var(--ui-color-surface-hover, #f0f0f0);
}
:host([selected]) {
    background-color: var(--ui-color-surface-selected, #e6f4ff);
}
:host([focused]) {
    outline: 1px solid var(--ui-color-primary, #1677ff);
    outline-offset: -1px;
}
:host([disabled]) {
    opacity: 0.45;
    cursor: not-allowed;
}
:host([drop-position="before"]) {
    box-shadow: inset 0 2px 0 0 var(--ui-color-primary, #1677ff);
}
:host([drop-position="after"]) {
    box-shadow: inset 0 -2px 0 0 var(--ui-color-primary, #1677ff);
}
:host([drop-position="inside"]) {
    outline: 1px dashed var(--ui-color-primary, #1677ff);
    outline-offset: -1px;
    background-color: var(--ui-color-surface-selected, #e6f4ff);
}
:host([custom]) > section.row {
    display: none;
}
section.row {
    display: flex;
    align-items: center;
    width: 100%;
    height: 100%;
    padding: 0 6px;
    box-sizing: border-box;
    overflow: hidden;
}
[ref=tab] {
    display: inline-block;
    flex-shrink: 0;
    padding-left: calc(var(--item-tab, 0) * 18px);
}
[ref=arrow] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 16px;
    height: 16px;
    margin-right: 4px;
    cursor: pointer;
    transition: transform var(--ui-anim-duration, 0.2s) ease;
}
[ref=arrow][fold] {
    transform: rotate(-90deg);
}
[ref=arrow][hidden] {
    visibility: hidden;
    pointer-events: none;
}
[ref=arrow]:before {
    content: '';
    display: inline-block;
    width: 5px;
    height: 5px;
    transform: translateY(-1px) rotate(-135deg);
    border-left: 1.5px solid var(--ui-color-text-secondary, #8c8c8c);
    border-top: 1.5px solid var(--ui-color-text-secondary, #8c8c8c);
}
[ref=name] {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: inherit;
}
`;

export class TreeItemElement extends BaseElement {
    get HTMLTemplate() {
        return HTML;
    }

    get HTMLStyle() {
        return STYLE;
    }

    get defaultData(): {
        data: TreeItemRenderData;
    } {
        return {
            data: {
                id: '',
                name: '',
                fold: false,
                arrow: false,
                disabled: false,
                tab: 0,
                parentId: null,
                index: -1,
                data: {},
            },
        };
    }

    public root!: HTMLElement | ShadowRoot;

    private hasLightElementChildren(): boolean {
        if (this.children && typeof this.children.length === 'number') {
            return this.children.length > 0;
        }
        if (this.childNodes && this.childNodes.length > 0) {
            for (let i = 0; i < this.childNodes.length; i++) {
                const node = this.childNodes[i] as unknown as { tagName?: string; nodeType?: number };
                if (node.nodeType === 1 || (node.tagName && !node.tagName.startsWith('#'))) {
                    return true;
                }
            }
        }
        return Boolean(this.innerHTML && this.innerHTML.trim().length > 0);
    }

    private bindEvent() {
        const $arrow = this.root.querySelector('[ref=arrow]');
        if ($arrow) {
            $arrow.addEventListener('mousedown', (event) => {
                event.stopPropagation();
            });
            $arrow.addEventListener('click', (event) => {
                event.stopPropagation();
                event.preventDefault();
                const data = this.data.getProperty('data');
                if (!data || data.disabled || !data.arrow) {
                    return;
                }
                this.dispatch<DetailChangeFold>('change-fold', {
                    detail: {
                        elem: this,
                        fold: !data.fold,
                    },
                });
            });
        }
    }

    onInit() {
        if (this.hasLightElementChildren()) {
            this.setAttribute('custom', '');
            this.root = this;
        } else {
            this.removeAttribute('custom');
            this.root = this.shadowRoot;
        }
        this.bindEvent();
    }
}

registerElement('tree-item', TreeItemElement);
