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
    static get observedAttributes(): string[] {
        return ['value', 'placeholder', 'name', 'maxlength', 'type', 'disabled', 'readonly', 'clearable', 'invalid'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    private $in: HTMLInputElement | null = null;
    private $cl: HTMLElement | null = null;
    private val = '';
    private exp = false;
    private com = '';

    public get value(): string {
        return this.$in ? this.$in.value : this.val;
    }

    public set value(v: string) {
        const s = v == null ? '' : String(v);
        this.val = s;
        this.exp = true;
        if (this.$in && this.$in.value !== s) this.$in.value = s;
        this.syncState();
    }

    private syncState(): void {
        const f = this.value.length > 0;
        this.reflectState('filled', f);
        this.reflectState('empty', !f);
        if (this.$cl) {
            const ok = f && this.hasAttribute('clearable') && !this.hasAttribute('disabled') && !this.hasAttribute('readonly');
            ok ? this.$cl.removeAttribute('hidden') : this.$cl.setAttribute('hidden', '');
        }
    }

    private syncAttrs(): void {
        const el: any = this.$in;
        if (!el) return;
        el.setAttribute('type', this.getAttribute('type') || 'text');
        for (const k of ['placeholder', 'name', 'maxlength']) {
            const v = this.getAttribute(k);
            v !== null ? el.setAttribute(k, v) : el.removeAttribute(k);
        }
        const d = (el.disabled = this.hasAttribute('disabled'));
        const r = (el.readOnly = this.hasAttribute('readonly'));
        d ? el.setAttribute('disabled', '') : el.removeAttribute('disabled');
        r ? el.setAttribute('readonly', '') : el.removeAttribute('readonly');
        this.syncState();
    }

    private commit(e?: Event): void {
        if (this.value !== this.com) {
            this.com = this.value;
            this.dispatch<InputValueDetail>('change', { detail: { value: this.value, originalEvent: e } });
        }
    }

    protected onInit(): void {
        const $in = (this.$in = this.shadowRoot.querySelector('input')!);
        const $cl = (this.$cl = this.shadowRoot.querySelector('b')!);
        if (!this.exp && this.hasAttribute('value')) this.val = this.getAttribute('value') || '';
        $in.value = this.com = this.val;

        this.data.addAttributeListener('value', (v) => {
            if (!this.exp || this.value !== v) this.value = this.com = v;
        });
        for (const a of ['placeholder', 'name', 'maxlength', 'type', 'disabled', 'readonly', 'clearable', 'invalid']) {
            this.data.addAttributeListener(a, () => this.syncAttrs());
        }

        $in.addEventListener('focus', () => {
            this.com = this.value;
            this.reflectState('focused', true);
        });
        $in.addEventListener('blur', (e) => {
            this.reflectState('focused', false);
            this.commit(e);
        });
        $in.addEventListener('input', (e) => {
            e.stopPropagation();
            this.val = $in.value;
            this.exp = true;
            this.syncState();
            this.dispatch<InputValueDetail>('input', { detail: { value: this.val, originalEvent: e } });
        });
        $in.addEventListener('change', (e) => {
            e.stopPropagation();
            this.commit(e);
        });
        $in.addEventListener('keydown', (e: KeyboardEvent) => e.key === 'Enter' && this.commit(e));
        $cl.addEventListener('pointerdown', (e) => e.preventDefault());
        $cl.addEventListener('click', (e) => {
            e.stopPropagation();
            this.clear(e);
        });
        this.syncAttrs();
    }

    public focus(): void {
        this.$in?.focus?.();
    }

    public blur(): void {
        this.$in?.blur?.();
    }

    public select(): void {
        this.$in?.select?.();
    }

    public clear(originalEvent?: Event): void {
        if (this.hasAttribute('disabled') || this.hasAttribute('readonly')) return;
        const had = this.value !== '';
        this.value = this.com = '';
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
