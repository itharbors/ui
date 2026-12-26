'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export type PanelPadding = 'none' | 'sm' | 'md' | 'lg';

const HTML = /*html*/`<div part="base"><header part="header" hidden><slot name="header"><span></span></slot></header><section part="body"><slot></slot></section><footer part="footer" hidden><slot name="footer"></slot></footer></div>`;

const STYLE = /*css*/`
:host { display: block; color: var(--ui-color-text); font-size: var(--ui-font-size); }
[hidden] { display: none !important; }
div { display: flex; flex-direction: column; box-sizing: border-box; height: 100%; background: var(--ui-color-surface); border-radius: var(--ui-radius); }
:host([bordered]) div { border: 1px solid var(--ui-color-border); }
header { padding: 8px 12px; font-weight: 600; border-bottom: 1px solid var(--ui-color-border); }
section { flex: 1; padding: 12px; }
:host([padding="none"]) section { padding: 0; }
:host([padding="sm"]) section { padding: 8px; }
:host([padding="lg"]) section { padding: 16px; }
footer { padding: 8px 12px; border-top: 1px solid var(--ui-color-border); }
`;

export class PanelElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['title', 'bordered', 'padding'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    private has(n: string): boolean {
        const s = this.shadowRoot.querySelector(`slot[name="${n}"]`) as HTMLSlotElement | null;
        // Flattening would count the header's fallback span even without a title.
        return s?.assignedNodes ? s.assignedNodes().length > 0 : !!this.querySelector(`[slot="${n}"]`);
    }

    protected onInit(): void {
        const $h = this.shadowRoot.querySelector('header')!;
        const $t = $h.querySelector('span')!;
        const $f = this.shadowRoot.querySelector('footer')!;
        const sync = () => {
            const t = this.getAttribute('title') || '';
            $t.textContent = t;
            t || this.has('header') ? $h.removeAttribute('hidden') : $h.setAttribute('hidden', '');
            this.has('footer') ? $f.removeAttribute('hidden') : $f.setAttribute('hidden', '');
        };
        this.data.addAttributeListener('title', sync);
        for (const n of ['header', 'footer']) this.shadowRoot.querySelector(`slot[name="${n}"]`)?.addEventListener('slotchange', sync);
        sync();
    }
}

export function definePanel(): void {
    registerElement('panel', PanelElement);
}
