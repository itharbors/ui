'use strict';

import { registerElement } from '@itharbors/ui-core';
import { FormElement } from '@itharbors/ui-core/form';

export type ButtonColor = 'default' | 'primary' | 'success' | 'warn' | 'danger';
export type ButtonVariant = 'solid' | 'hollow' | 'ghost';
export type ButtonSize = 'sm' | 'md' | 'lg';
export type ButtonType = 'button' | 'submit' | 'reset';

const HTML = /*html*/`<div part="base"><i part="spinner"></i><span part="prefix"><slot name="prefix"></slot></span><span part="label"><slot></slot></span><span part="suffix"><slot name="suffix"></slot></span></div>`;

const STYLE = /*css*/`
:host { --c: var(--ui-color-text); --b: var(--ui-color-border); --g: transparent; display: inline-flex; vertical-align: middle; user-select: none; outline: 0; }
:host([color="primary"]) { --c: var(--ui-color-primary); --b: var(--ui-color-primary); }
:host([color="success"]) { --c: var(--ui-color-success); --b: var(--ui-color-success); }
:host([color="warn"]) { --c: var(--ui-color-warn); --b: var(--ui-color-warn); }
:host([color="danger"]) { --c: var(--ui-color-danger); --b: var(--ui-color-danger); }
:host([variant="solid"]) { --g: var(--b); --c: #fff; }
:host([variant="solid"]:not([color])), :host([variant="solid"][color="default"]) { --g: var(--ui-color-surface); --c: var(--ui-color-text); }
:host([variant="ghost"]) { --b: transparent; }
div {
    display: inline-flex; align-items: center; justify-content: center; gap: 6px; width: 100%;
    min-height: var(--ui-line-height); padding: 2px 10px; font-size: var(--ui-font-size);
    border-radius: var(--ui-radius); border: 1px solid var(--b); background: var(--g); color: var(--c);
    cursor: pointer; box-sizing: border-box;
}
:host([size="sm"]) div { min-height: 20px; padding: 0 7px; font-size: calc(var(--ui-font-size) - 1px); }
:host([size="lg"]) div { min-height: 30px; padding: 4px 14px; font-size: calc(var(--ui-font-size) + 2px); }
:host(:not([aria-disabled]):not([variant="solid"]):hover) div { background: var(--ui-color-surface-hover); }
:host([variant="solid"]:not([aria-disabled]):hover) div { filter: brightness(1.08); }
:host([focused]) div { outline: 1px solid var(--ui-color-primary); outline-offset: 1px; }
:host([active]) div { opacity: .85; }
:host([aria-disabled]) { opacity: .45; }
:host([aria-disabled]) div { cursor: not-allowed; }
@keyframes s { to { transform: rotate(360deg); } }
i { display: none; width: 12px; height: 12px; border: 1.5px solid; border-right-color: transparent; border-radius: 50%; animation: s .6s linear infinite; }
:host([loading]) i { display: block; }
`;

export class ButtonElement extends FormElement {
    #tab = '0';
    #writing?: boolean;

    // Same-value writes also matter when a blocked button already displays -1.
    attributeChangedCallback(key: string, old: string | null, value: string | null) {
        if (!this.#writing) {
            if (key === 'tabindex') this.#tab = value ?? '0';
            this.syncControl?.();
        }
        super.attributeChangedCallback(key, old, value);
    }

    static get observedAttributes(): string[] {
        return ['color', 'variant', 'size', 'disabled', 'loading', 'type', 'tabindex'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    public get disabled(): boolean {
        return this.hasAttribute('disabled');
    }

    public set disabled(v: boolean) {
        this.reflectState('disabled', !!v);
    }

    public get loading(): boolean {
        return this.hasAttribute('loading');
    }

    public set loading(v: boolean) {
        this.reflectState('loading', !!v);
    }

    protected onInit(): void {
        if (!this.hasAttribute('role')) this.setAttribute('role', 'button');
        const active = () => this.reflectState('active', true);
        const off = () => this.reflectState('active', false);
        const sync = this.syncControl = () => {
            this.loading ? this.setAttribute('aria-busy', 'true') : this.removeAttribute('aria-busy');
            if (this.unavailable) off();
            this.#writing = true;
            this.syncFocusable(this, this.#tab);
            this.#writing = false;
        };

        this.bindFocus(this, undefined, off);
        this.bindKeys(this, e => {
            if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                active();
                if (e.key === 'Enter') this.click();
            }
        });
        const map: Record<string, (e: any) => void> = {
            pointerdown: (e) => !this.unavailable && !e.button && active(),
            pointerup: off,
            pointercancel: off,
            pointerleave: off,
            keyup: (e) => {
                if (e.key === ' ' && this.hasAttribute('active')) this.click();
                if (e.key === 'Enter' || e.key === ' ') off();
            },
        };
        for (const k in map) this.addEventListener(k, map[k]);

        this.addEventListener(
            'click',
            (e: any) => {
                if (this.unavailable) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    return;
                }
                const t = this.getAttribute('type');
                if (t === 'submit' || t === 'reset') {
                    const form = this.internals ? this.internals.form : this.closest('form');
                    setTimeout(() => {
                        if (e.defaultPrevented || this.unavailable || !this.isConnected) return;
                        t === 'submit' ? form?.requestSubmit() : form?.reset();
                    });
                }
            },
            true,
        );
        sync();
    }

    protected get unavailable() {
        return this.loading || super.unavailable;
    }

    public click(): void {
        if (!this.unavailable) super.click();
    }
}

export function defineButton(): void {
    registerElement('button', ButtonElement);
}
