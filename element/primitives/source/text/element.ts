'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export type TextType = 'default' | 'secondary' | 'primary' | 'success' | 'warn' | 'danger';
export type TextSize = 'sm' | 'md' | 'lg';
export type TextWeight = 'normal' | 'medium' | 'bold';

const HTML = /*html*/`<span part="base"><slot></slot></span>`;

const STYLE = /*css*/`
:host { display: inline; color: var(--ui-color-text); font-size: var(--ui-font-size); line-height: 1.5; }
:host([type="secondary"]) { color: var(--ui-color-text-secondary); }
:host([type="primary"]) { color: var(--ui-color-primary); }
:host([type="success"]) { color: var(--ui-color-success); }
:host([type="warn"]) { color: var(--ui-color-warn); }
:host([type="danger"]) { color: var(--ui-color-danger); }
:host([size="sm"]) { font-size: calc(var(--ui-font-size) - 1px); }
:host([size="lg"]) { font-size: calc(var(--ui-font-size) + 2px); }
:host([weight="normal"]) { font-weight: 400; }
:host([weight="medium"]) { font-weight: 500; }
:host([weight="bold"]) { font-weight: 600; }
:host([disabled]) { opacity: .45; cursor: not-allowed; }
:host([code]) span { font: .9em monospace; padding: 0 4px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius); background: var(--ui-color-surface-hover); }
:host([truncate]) { display: inline-block; max-width: 100%; vertical-align: top; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
`;

export class TextElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['type', 'size', 'weight', 'code', 'truncate', 'disabled'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }
}

export function defineText(): void {
    registerElement('text', TextElement);
}
