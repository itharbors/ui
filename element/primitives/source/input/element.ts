'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export type InputType = 'text' | 'password' | 'search' | 'url' | 'email';

export interface InputValueDetail {
    value: string;
    originalEvent?: Event;
}

const HTML = /*html*/`<div part="base"><span part="prefix"><slot name="prefix"></slot></span><input part="input" /><b part="clear" role="button" aria-label="Clear" hidden>×</b><span part="suffix"><slot name="suffix"></slot></span></div>`;

const STYLE = /*css*/`
:host { display: inline-flex; vertical-align: middle; min-width: 140px; }
[hidden] { display: none !important; }
div {
    display: inline-flex; align-items: center; gap: 6px; width: 100%; min-height: var(--ui-line-height);
    padding: 0 8px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius);
    background: var(--ui-color-surface); color: var(--ui-color-text); font-size: var(--ui-font-size);
    box-sizing: border-box; transition: border-color var(--ui-anim-duration);
}
:host([focused]) div { border-color: var(--ui-color-primary); outline: 1px solid var(--ui-color-primary); outline-offset: -1px; }
:host([invalid]) div { border-color: var(--ui-color-danger); }
:host([disabled]) { opacity: .45; }
:host([disabled]) div, :host([disabled]) input { cursor: not-allowed; }
input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 2px 0; }
b { font-weight: 400; cursor: pointer; color: var(--ui-color-text-secondary); font-size: 14px; line-height: 1; user-select: none; padding: 0 2px; }
b:hover { color: var(--ui-color-text); }
`;

export class InputElement extends BaseElement {
    static get formAssociated() { return true; }
    #form = this.attachInternals?.();

    static get observedAttributes(): string[] {
        return ['value', 'clearable', 'invalid', 'placeholder', 'name', 'maxlength', 'type', 'disabled', 'readonly', 'required', 'autocomplete', 'aria-label'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    #input?: HTMLInputElement;
    #clearButton?: HTMLElement;
    #com = '';

    public get value(): string {
        return this.#input?.value ?? this.#com;
    }

    public set value(v: string) {
        const before = this.value;
        const s = String(v ?? '');
        if (!this.#input) this.#com = s;
        else if (before !== s) this.#input.value = s;
        this.#syncState(before);
    }

    #syncState(before = this.value): void {
        // Only an effective programmatic change replaces the pending edit.
        const value = this.value;
        if (before !== value) this.#com = value;
        const f = !!value;
        this.reflectState('filled', f);
        this.reflectState('empty', !f);
        const el = this.#input;
        if (el) {
            this.#clearButton!.hidden = !f || !this.hasAttribute('clearable') || el.disabled || el.readOnly;
            this.#form?.setFormValue(value);
            this.#form?.setValidity(el.validity, el.validationMessage, el);
        }
    }

    protected formResetCallback() {
        this.value = this.getAttribute('value') || '';
        this.#com = this.value;
    }

    protected formDisabledCallback(disabled: boolean) {
        if (this.#input) {
            this.#input.disabled = disabled;
            this.#syncState();
        }
    }

    #commit(e?: Event): void {
        const value = this.value;
        if (value !== this.#com) {
            this.#com = value;
            this.dispatch<InputValueDetail>('change', { detail: { value, originalEvent: e } });
        }
    }

    protected onInit(): void {
        const $in = (this.#input = this.shadowRoot.querySelector('input')!);
        const $cl = (this.#clearButton = this.shadowRoot.querySelector('b')!);
        // Store the native, sanitized value before BaseElement replays attributes.
        this.value = this.#com;
        this.#com = $in.value;

        this.data.addAttributeListener('value', v => this.value = v);
        // The value listener above handles the property/attribute distinction.
        for (const a of (this.constructor as typeof InputElement).observedAttributes.slice(1)) {
            this.data.addAttributeListener(a, v => {
                const before = $in.value;
                if (a !== 'clearable' && a !== 'invalid') {
                    this.hasAttribute(a) ? $in.setAttribute(a, v) : $in.removeAttribute(a);
                }
                this.#syncState(before);
            });
        }

        $in.addEventListener('focus', () => {
            this.#com = this.value;
            this.reflectState('focused', true);
        });
        $in.addEventListener('blur', (e) => {
            this.reflectState('focused', false);
            this.#commit(e);
        });
        $in.addEventListener('input', (e) => {
            e.stopPropagation();
            this.#syncState();
            this.dispatch<InputValueDetail>('input', { detail: { value: $in.value, originalEvent: e } });
        });
        $in.addEventListener('change', (e) => {
            e.stopPropagation();
            this.#commit(e);
        });
        $in.addEventListener('keydown', (e: KeyboardEvent) => !e.isComposing && e.keyCode !== 229 && e.key === 'Enter' && this.#commit(e));
        $cl.addEventListener('pointerdown', (e) => e.preventDefault());
        $cl.addEventListener('click', (e) => {
            e.stopPropagation();
            this.clear(e);
        });
    }

    public focus(): void {
        this.#input?.focus?.();
    }

    public blur(): void {
        this.#input?.blur?.();
    }

    public select(): void {
        this.#input?.select?.();
    }

    public clear(originalEvent?: Event): void {
        if (this.#input?.disabled || this.#input?.readOnly) return;
        const had = this.value;
        this.value = this.#com = '';
        this.focus();
        this.dispatch('clear', { detail: {} });
        if (had) {
            this.dispatch<InputValueDetail>('input', { detail: { value: '', originalEvent } });
            this.dispatch<InputValueDetail>('change', { detail: { value: '', originalEvent } });
        }
    }
}

export function defineInput(): void {
    registerElement('input', InputElement);
}
