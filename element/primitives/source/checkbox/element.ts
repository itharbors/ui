'use strict';

import { registerElement } from '@itharbors/ui-core';
import { FormElement } from '@itharbors/ui-core/form';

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
slot { display: inline; }
:host(:disabled) { opacity: .45; }
:host(:disabled) [part="base"] { cursor: not-allowed; }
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

export class CheckboxElement extends FormElement {
    static get observedAttributes(): string[] {
        return ['checked', 'indeterminate', 'disabled', 'name', 'value', 'required'];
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
        this.setFieldValue(this.checked ? this.value : null);
        this.setAttribute('aria-checked', this.indeterminate ? 'mixed' : this.checked ? 'true' : 'false');
        this.syncFocusable(this);
    }

    private toggle(): void {
        if (this.unavailable) return;
        const next = this.indeterminate ? true : !this.checked;
        this.reflectState('indeterminate', false);
        this.reflectState('checked', next);
        this.syncAria();
        this.dispatch<CheckboxChangeDetail>('change', { detail: { checked: next } });
    }

    protected onInit(): void {
        this.bindToggle('checkbox', () => this.syncAria(), () => this.toggle());
    }
}

export function defineCheckbox(): void {
    registerElement('checkbox', CheckboxElement);
}
