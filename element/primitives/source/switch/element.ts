'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export interface SwitchChangeDetail {
    checked: boolean;
}

const HTML = /*html*/`<div part="base"><i part="track"><b part="thumb"></b></i><span part="label"><slot></slot></span></div>`;

const STYLE = /*css*/`
:host { display: inline-flex; vertical-align: middle; user-select: none; outline: 0; }
div { display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: var(--ui-color-text); font-size: var(--ui-font-size); line-height: 1.4; }
:host([disabled]) { opacity: .45; }
:host([disabled]) div { cursor: not-allowed; }
i {
    display: inline-flex; align-items: center; width: 30px; height: 16px; padding: 1px; border-radius: 99px;
    border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-hover); box-sizing: border-box; flex-shrink: 0; transition: .2s;
}
:host([focused]) i { outline: 1px solid var(--ui-color-primary); outline-offset: 1px; }
:host([checked]) i { background: var(--ui-color-primary); border-color: var(--ui-color-primary); }
b { width: 12px; height: 12px; border-radius: 50%; background: var(--ui-color-surface); border: 1px solid var(--ui-color-border); box-sizing: border-box; transition: .2s; }
:host([checked]) b { transform: translateX(14px); background: #fff; border-color: transparent; }
`;

export class SwitchElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['checked', 'disabled', 'name', 'value'];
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
        this.reflectState('checked', !!v);
        this.sync();
    }

    public get disabled(): boolean {
        return this.hasAttribute('disabled');
    }

    public set disabled(v: boolean) {
        this.reflectState('disabled', !!v);
        this.sync();
    }

    public get value(): string {
        return this.getAttribute('value') || 'on';
    }

    public set value(v: string) {
        this.setAttribute('value', String(v));
    }

    private sync(): void {
        const d = this.disabled;
        this.setAttribute('aria-checked', `${this.checked}`);
        d ? this.setAttribute('aria-disabled', 'true') : this.removeAttribute('aria-disabled');
        this.setAttribute('tabindex', d ? '-1' : '0');
    }

    private toggle(): void {
        if (this.disabled) return;
        const n = !this.checked;
        this.reflectState('checked', n);
        this.sync();
        this.dispatch<SwitchChangeDetail>('change', { detail: { checked: n } });
    }

    protected onInit(): void {
        if (!this.hasAttribute('role')) this.setAttribute('role', 'switch');
        this.data.addAttributeListener('checked', () => this.sync());
        this.data.addAttributeListener('disabled', () => this.sync());
        this.addEventListener('focus', () => !this.disabled && this.reflectState('focused', true));
        this.addEventListener('blur', () => this.reflectState('focused', false));
        this.addEventListener('click', (e) => (this.disabled ? e.preventDefault() : this.toggle()));
        this.addEventListener('keydown', (e: KeyboardEvent) => {
            if (!this.disabled && (e.key === ' ' || e.key === 'Enter')) {
                e.preventDefault();
                this.toggle();
            }
        });
        this.sync();
    }
}

export function defineSwitch(): void {
    registerElement('switch', SwitchElement);
}
