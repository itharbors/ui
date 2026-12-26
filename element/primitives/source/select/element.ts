'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';
import { definePopup } from '../popup/element';
import type { PopupElement } from '../popup/element';

export interface SelectOption {
    value: string;
    label: string;
    disabled?: boolean;
    description?: string;
    render?: () => Node;
}

export interface SelectChangeDetail {
    value: string;
    option: SelectOption | null;
}

export interface SelectOpenChangedDetail {
    open: boolean;
}

const HTML = /*html*/`<div part="base"><v-popup sync-width="min" exportparts="popup"><header slot="anchor" part="trigger" role="combobox" aria-haspopup="listbox"><span part="prefix"><slot name="prefix"></slot></span><em part="value"></em><b part="clear">×</b><i part="arrow">▾</i></header><section part="listbox" role="listbox"></section></v-popup><slot hidden></slot></div>`;

const STYLE = /*css*/`
:host { display: inline-flex; vertical-align: middle; min-width: 140px; }
[hidden], b { display: none; }
:host([filled][clearable]:not([disabled])) b { display: inline; }
[part="base"], v-popup, header { display: inline-flex; width: 100%; }
header, section { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius); background: var(--ui-color-surface); color: var(--ui-color-text); font-size: var(--ui-font-size); box-sizing: border-box; }
header, [part="option"], b { cursor: pointer; user-select: none; }
em, [part="option"] { font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
header { align-items: center; gap: 6px; min-height: var(--ui-line-height); padding: 0 8px; outline: 0; }
:host([focused]) header, :host([open]) header { border-color: var(--ui-color-primary); }
:host([invalid]) header { border-color: var(--ui-color-danger); }
:host([disabled]) { opacity: .45; }
:host([disabled]) header { cursor: not-allowed; }
em { flex: 1; min-width: 0; }
:host([empty]) em, b, i, [part="empty"] { color: var(--ui-color-text-secondary); }
b { font-weight: 400; padding: 0 2px; }
i { font-style: normal; transition: .2s; }
:host([open]) i { transform: rotate(180deg); }
section { max-height: 220px; overflow: auto; padding: 4px 0; }
[part="option"] { padding: 5px 10px; white-space: pre-line; }
[part="option"][active], [part="option"]:hover { background: var(--ui-color-surface-hover); }
[part="option"][selected] { background: var(--ui-color-surface-selected); }
[part="option"][disabled] { opacity: .45; cursor: not-allowed; background: none; }
[part="empty"] { padding: 8px 10px; }
`;

export class SelectElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['value', 'placeholder', 'disabled', 'clearable', 'invalid', 'open', 'placement'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    #opts: SelectOption[] = [];
    #js = false;
    #v = '';
    #exp = false;
    #tr?: HTMLElement;
    #up?: (reRender?: boolean) => void;
    #so?: (next: boolean, emit: boolean) => void;

    public get options(): SelectOption[] {
        return this.#opts;
    }

    public set options(list: SelectOption[]) {
        this.setOptions(list);
    }

    public setOptions(list: SelectOption[]): void {
        this.#js = true;
        this.#opts = (list || []).map((o) => ({
            ...o,
            value: `${o.value ?? ''}`,
            label: `${o.label ?? o.value ?? ''}`,
            disabled: !!o.disabled,
        }));
        this.#up?.(true);
    }

    public get value(): string {
        return this.#v;
    }

    public set value(v: string) {
        this.#v = v == null ? '' : `${v}`;
        this.#exp = true;
        this.#up?.();
    }

    public get open(): boolean {
        return this.hasAttribute('open');
    }

    public set open(v: boolean) {
        this.#so ? this.#so(!!v, false) : this.reflectState('open', !!v);
    }

    public clear(): void {
        if (this.hasAttribute('disabled')) return;
        const had = this.#v !== '';
        this.value = '';
        this.dispatch('clear', { detail: {} });
        if (had) this.dispatch('change', { detail: { value: '', option: null } });
    }

    public focus(): void {
        this.#tr?.focus();
    }

    public blur(): void {
        this.#tr?.blur();
    }

    protected onInit(): void {
        const q = (s: string) => this.shadowRoot.querySelector(s) as any;
        const dis = () => this.hasAttribute('disabled');
        const $pop = q('v-popup') as PopupElement;
        const $tr = (this.#tr = q('header') as HTMLElement);
        const $val = q('em') as HTMLElement;
        const $cl = q('b') as HTMLElement;
        const $lb = q('section') as HTMLElement;
        let idx = -1;

        if (!this.#exp) this.#v = this.getAttribute('value') || '';

        const step = (i: number, d: 1 | -1) => {
            for (; i >= 0 && i < this.#opts.length; i += d) if (!this.#opts[i].disabled) return i;
            return -1;
        };

        const up = (this.#up = (reRender?: boolean) => {
            if (reRender) {
                $lb.textContent = '';
                if (!this.#opts.length) {
                    const e = document.createElement('div');
                    e.setAttribute('part', 'empty');
                    e.textContent = 'No options';
                    $lb.appendChild(e);
                } else {
                    this.#opts.forEach((o, i) => {
                        const el = document.createElement('div');
                        el.addEventListener('click', () => pick(i));
                        el.setAttribute('part', 'option');
                        el.setAttribute('role', 'option');
                        if (o.render) el.appendChild(o.render());
                        else el.textContent = o.description ? o.label + '\n' + o.description : o.label;
                        if (o.disabled) {
                            el.setAttribute('disabled', '');
                            el.setAttribute('aria-disabled', 'true');
                        }
                        $lb.appendChild(el);
                    });
                }
            }
            const f = this.#v !== '';
            const hit = f && this.#opts.find((o) => o.value === this.#v);
            this.reflectState('filled', f);
            this.reflectState('empty', !f);
            $val.textContent = hit ? hit.label : this.#v || this.getAttribute('placeholder') || '';
            $pop.setAttribute('placement', this.getAttribute('placement') || '');
            $pop.open = this.open;
            $tr.setAttribute('aria-expanded', `${this.open}`);
            $tr.tabIndex = dis() ? -1 : 0;
            $tr.setAttribute('aria-disabled', String(dis()));
            const list = $lb.querySelectorAll('[part="option"]');
            for (let i = 0; i < list.length; i++) {
                const el = list[i];
                const sel = !!(this.#v && this.#opts[i]?.value === this.#v);
                el.setAttribute('aria-selected', `${sel}`);
                el.toggleAttribute('selected', sel);
                el.toggleAttribute('active', i === idx);
            }
        });

        const setOpen = (this.#so = (next: boolean, emit: boolean) => {
            if ((next && dis()) || this.open === next) return;
            this.reflectState('open', next);
            if (next) {
                const s = this.#opts.findIndex((o) => o.value === this.#v && !o.disabled);
                idx = s >= 0 ? s : step(0, 1);
            }
            up();
            if (emit) this.dispatch('open-changed', { detail: { open: next } });
        });

        const pick = (i: number) => {
            const o = this.#opts[i];
            if (!o || o.disabled || dis()) return;
            const chg = this.#v !== o.value;
            this.value = o.value;
            setOpen(false, true);
            this.focus();
            if (chg) this.dispatch('change', { detail: { value: o.value, option: o.value ? o : null } });
        };

        const ref = () => {
            if (!this.#js) {
                this.#opts = Array.from(this.querySelectorAll('option'), n => {
                    const v = `${n.getAttribute('value') ?? n.textContent ?? ''}`;
                    if (!this.#exp && n.hasAttribute('selected')) this.#v = v;
                    return { description: n.dataset?.description, value: v, label: (n.textContent || v).trim(), disabled: n.hasAttribute('disabled') };
                });
            }
            up(true);
        };
        ref();
        q('slot[hidden]')?.addEventListener('slotchange', ref);

        this.data.addAttributeListener('value', (v) => this.#v !== v && (this.value = v));
        for (const a of ['placeholder', 'disabled', 'open', 'placement']) {
            this.data.addAttributeListener(a, () => (dis() && setOpen(false, false), up()));
        }

        $tr.addEventListener('focus', () => !dis() && this.reflectState('focused', true));
        $tr.addEventListener('blur', () => this.reflectState('focused', false));
        $tr.addEventListener('click', () => !dis() && setOpen(!this.open, true));
        for (const x of [$cl, $lb]) x.addEventListener('pointerdown', (e: Event) => e.preventDefault());
        $cl.addEventListener('click', (e: Event) => (e.stopPropagation(), this.clear()));
        $tr.addEventListener('keydown', (e: KeyboardEvent) => {
            if (dis() || e.isComposing) return;
            const k = e.key;
            if (k === 'ArrowDown' || k === 'ArrowUp') {
                e.preventDefault();
                if (!this.open) return setOpen(true, true);
                const d = k === 'ArrowDown' ? 1 : -1;
                const n = step(d > 0 ? idx + 1 : idx <= 0 ? this.#opts.length - 1 : idx - 1, d);
                if (n >= 0) ((idx = n), up());
            } else if (k === 'Enter' || k === ' ') {
                e.preventDefault();
                !this.open ? setOpen(true, true) : idx >= 0 && pick(idx);
            } else if (k === 'Escape' && this.open) {
                e.preventDefault();
                setOpen(false, true);
            } else if (!k[1] && !e.ctrlKey && !e.metaKey) {
                const h = this.#opts.findIndex((o) => !o.disabled && o.label.toLowerCase().startsWith(k.toLowerCase()));
                if (h >= 0) this.open ? ((idx = h), up()) : pick(h);
            }
        });
    }

    protected onMounted(signal: AbortSignal): void {
        document.addEventListener('pointerdown', e => {
            if (this.open && !e.composedPath?.().includes(this)) this.#so?.(false, true);
        }, { signal });
    }
}

export function defineSelect(): void {
    definePopup();
    registerElement('select', SelectElement);
}
