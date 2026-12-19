'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export type DividerOrientation = 'horizontal' | 'vertical';

const HTML = /*html*/`<div part="base"><i part="line-start"></i><b part="label"><slot></slot></b><i part="line-end"></i></div>`;

const STYLE = /*css*/`
:host { display: block; margin: 10px 0; color: var(--ui-color-text-secondary); font-size: var(--ui-font-size); }
:host([orientation="vertical"]) { display: inline-block; height: 1em; vertical-align: middle; margin: 0 8px; }
div { display: flex; align-items: center; height: 100%; }
:host([orientation="vertical"]) div { flex-direction: column; }
i { flex: 1; border: 0 solid var(--ui-color-border); border-top-width: 1px; }
:host([orientation="vertical"]) i { border-width: 0 0 0 1px; }
:host([dashed]) i { border-style: dashed; }
b { font: inherit; padding: 0 8px; white-space: nowrap; }
:host([empty]) b, :host([empty]) i:last-child { display: none; }
`;

export class DividerElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['orientation', 'dashed'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    protected onInit(): void {
        const u = () => {
            this.setAttribute('role', 'separator');
            this.setAttribute('aria-orientation', this.getAttribute('orientation') === 'vertical' ? 'vertical' : 'horizontal');
            this.reflectState('empty', !(this.textContent?.trim() || this.children?.length));
        };
        this.data.addAttributeListener('orientation', u);
        this.shadowRoot.querySelector('slot')?.addEventListener('slotchange', u);
        u();
    }
}

export function defineDivider(): void {
    registerElement('divider', DividerElement);
}
