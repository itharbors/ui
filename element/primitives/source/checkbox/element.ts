'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export interface CheckboxChangeDetail {
    checked: boolean;
}

const HTML = /*html*/`
<div part="base">
    <span part="control"><span part="indicator"></span></span>
    <span part="label"><slot></slot></span>
</div>
`;

const STYLE = /*css*/`
:host { display: inline-flex; vertical-align: middle; user-select: none; outline: none; }
[part="base"] { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: var(--ui-color-text); font-size: var(--ui-font-size); line-height: 1.4; }
:host([disabled]) { opacity: .45; }
:host([disabled]) [part="base"] { cursor: not-allowed; }
[part="control"] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 14px;
    height: 14px;
    border: 1px solid var(--ui-color-border);
    border-radius: 3px;
    background: var(--ui-color-surface);
    box-sizing: border-box;
    flex-shrink: 0;
    transition: border-color var(--ui-anim-duration), background-color var(--ui-anim-duration);
}
:host([focused]) [part="control"] { outline: 1px solid var(--ui-color-primary); outline-offset: 1px; }
:host([checked]) [part="control"], :host([indeterminate]) [part="control"] { border-color: var(--ui-color-primary); background: var(--ui-color-primary); }
[part="indicator"] { display: none; box-sizing: border-box; }
:host([checked]:not([indeterminate])) [part="indicator"] {
    display: block;
    width: 4px;
    height: 8px;
    border-right: 1.5px solid #fff;
    border-bottom: 1.5px solid #fff;
    transform: translateY(-1px) rotate(45deg);
}
:host([indeterminate]) [part="indicator"] { display: block; width: 8px; height: 1.5px; background: #fff; }
`;

export class CheckboxElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['checked', 'indeterminate', 'disabled', 'name', 'value'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    public get checked(): boolean {
        return this.hasAttribute('checked');
    }

    public set checked(v: boolean) {
        this.reflectState('checked', Boolean(v));
        this.syncAria();
    }

    public get indeterminate(): boolean {
        return this.hasAttribute('indeterminate');
    }

    public set indeterminate(v: boolean) {
        this.reflectState('indeterminate', Boolean(v));
        this.syncAria();
    }

    public get disabled(): boolean {
        return this.hasAttribute('disabled');
    }

    public set disabled(v: boolean) {
        this.reflectState('disabled', Boolean(v));
        this.syncAria();
    }

    public get value(): string {
        return this.getAttribute('value') || 'on';
    }

    public set value(v: string) {
        this.setAttribute('value', String(v));
    }

    private syncAria(): void {
        this.setAttribute('aria-checked', this.indeterminate ? 'mixed' : this.checked ? 'true' : 'false');
        if (this.disabled) {
            this.setAttribute('aria-disabled', 'true');
            this.setAttribute('tabindex', '-1');
        } else {
            this.removeAttribute('aria-disabled');
            this.setAttribute('tabindex', '0');
        }
    }

    private toggle(): void {
        if (this.disabled) return;
        const next = this.indeterminate ? true : !this.checked;
        this.reflectState('indeterminate', false);
        this.reflectState('checked', next);
        this.syncAria();
        this.dispatch<CheckboxChangeDetail>('change', { detail: { checked: next } });
    }

    protected onInit(): void {
        if (!this.hasAttribute('role')) this.setAttribute('role', 'checkbox');
        for (const a of ['checked', 'indeterminate', 'disabled']) this.data.addAttributeListener(a, () => this.syncAria());
        this.addEventListener('focus', () => !this.disabled && this.reflectState('focused', true));
        this.addEventListener('blur', () => this.reflectState('focused', false));
        this.addEventListener('click', (e) => (this.disabled ? e.preventDefault() : this.toggle()));
        this.addEventListener('keydown', (e: KeyboardEvent) => {
            if (!this.disabled && e.key === ' ') {
                e.preventDefault();
                this.toggle();
            }
        });
        this.syncAria();
    }
}

export function defineCheckbox(): void {
    registerElement('checkbox', CheckboxElement);
}
