'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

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

export class ButtonElement extends BaseElement {
    static get formAssociated() { return true; }
    #blocked?: boolean;
    #sync?: () => void;
    protected formDisabledCallback(value: boolean) {
        this.#blocked = value;
        this.#sync?.();
    }

    static get observedAttributes(): string[] {
        return ['color', 'variant', 'size', 'disabled', 'loading', 'type'];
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
        const internals = this.attachInternals?.();
        if (!this.hasAttribute('role')) this.setAttribute('role', 'button');
        const off = () => this.reflectState('active', false);
        const sync = this.#sync = () => {
            this.loading ? this.setAttribute('aria-busy', 'true') : this.removeAttribute('aria-busy');
            if (this.#isBlocked) {
                this.setAttribute('aria-disabled', 'true');
                this.setAttribute('tabindex', '-1');
                off();
            } else {
                this.removeAttribute('aria-disabled');
                this.setAttribute('tabindex', '0');
            }
        };

        this.data.addAttributeListener('disabled', sync);
        this.data.addAttributeListener('loading', sync);

        const map: Record<string, (e: any) => void> = {
            focus: () => !this.#isBlocked && this.reflectState('focused', true),
            blur: () => (this.reflectState('focused', false), off()),
            pointerdown: (e) => !this.#isBlocked && !e.button && this.reflectState('active', true),
            pointerup: off,
            pointercancel: off,
            pointerleave: off,
            keydown: (e) => {
                if (!this.#isBlocked && !e.isComposing && !e.repeat && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    this.reflectState('active', true);
                    if (e.key === 'Enter') this.click();
                }
            },
            keyup: (e) => {
                if (e.key === ' ' && this.hasAttribute('active')) this.click();
                if (e.key === 'Enter' || e.key === ' ') off();
            },
        };
        for (const k in map) this.addEventListener(k, map[k]);

        this.addEventListener(
            'click',
            (e: any) => {
                if (this.#isBlocked) {
                    e.preventDefault();
                    e.stopImmediatePropagation();
                    return;
                }
                const t = this.getAttribute('type');
                if (t === 'submit' || t === 'reset') {
                    const form = internals ? internals.form : this.closest('form');
                    setTimeout(() => {
                        if (e.defaultPrevented || this.#isBlocked || !this.isConnected) return;
                        t === 'submit' ? form?.requestSubmit() : form?.reset();
                    });
                }
            },
            true,
        );
        sync();
    }

    get #isBlocked() {
        return this.#blocked || this.disabled || this.loading;
    }

    public click(): void {
        if (!this.#isBlocked) super.click();
    }
}

export function defineButton(): void {
    registerElement('button', ButtonElement);
}
