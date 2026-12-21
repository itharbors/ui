'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export interface NumberValueDetail {
    value: number | null;
    originalEvent?: Event;
}

const HTML = /*html*/`<div part="base"><i part="prefix"><slot name="prefix"></slot></i><input part="input" inputmode="decimal" /><b part="suffix"><slot name="suffix"></slot></b><aside part="stepper"><button part="step-up" type="button" tabindex="-1">▴</button><button part="step-down" type="button" tabindex="-1">▾</button></aside></div>`;

const STYLE = /*css*/`
:host { display: inline-flex; vertical-align: middle; min-width: 110px; }
:host([disabled]) aside, :host([readonly]) aside, :host([controls="false"]) aside { display: none; }
div {
    display: inline-flex; align-items: center; width: 100%; min-height: var(--ui-line-height);
    border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius);
    background: var(--ui-color-surface); color: var(--ui-color-text); font-size: var(--ui-font-size);
    box-sizing: border-box; overflow: hidden;
}
:host([focused]) div, :host([scrubbing]) div { border-color: var(--ui-color-primary); outline: 1px solid var(--ui-color-primary); outline-offset: -1px; }
:host([invalid]) div { border-color: var(--ui-color-danger); }
:host([disabled]) { opacity: .45; }
:host([disabled]) * { cursor: not-allowed; }
i, b { font: inherit; color: var(--ui-color-text-secondary); user-select: none; }
i { display: inline-flex; align-items: center; padding-left: 7px; }
:host([scrub]:not([disabled]):not([readonly])) i { cursor: ew-resize; }
input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 2px 6px; }
b { padding-right: 6px; }
aside { display: flex; flex-direction: column; align-self: stretch; border-left: 1px solid var(--ui-color-border); }
button { flex: 1; border: 0; background: transparent; color: var(--ui-color-text-secondary); font-size: 9px; padding: 0 5px; cursor: pointer; }
button:hover { background: var(--ui-color-surface-hover); }
button:first-child { border-bottom: 1px solid var(--ui-color-border); }
`;

export function normalizeNumericValue(
    raw: number,
    min: number | null,
    max: number | null,
    precision: number | null,
    step: number,
): number {
    let v = min !== null && raw < min ? min : raw;
    if (max !== null && v > max) v = max;
    const s = String(step);
    const d = s.indexOf('.');
    const f = 10 ** (precision !== null && precision >= 0 ? precision : d < 0 ? 0 : s.length - d - 1);
    return Math.round(v * f) / f;
}

export class NumberElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['value', 'min', 'max', 'step', 'precision', 'placeholder', 'disabled', 'readonly', 'invalid', 'controls', 'scrub'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    #in: HTMLInputElement | null = null;
    #val: number | null = null;
    #exp = false;
    #com: number | null = null;

    #num(k: string): number | null {
        const r = this.getAttribute(k);
        const n = r ? Number(r) : NaN;
        return r !== null && r.trim() !== '' && Number.isFinite(n) ? n : null;
    }

    #stp(): number {
        const s = this.#num('step');
        return s && s > 0 ? s : 1;
    }

    #clp(v: number | null): number | null {
        return v === null || !Number.isFinite(v)
            ? null
            : normalizeNumericValue(v, this.#num('min'), this.#num('max'), this.#num('precision'), this.#stp());
    }

    public get value(): number | null {
        return this.#val;
    }

    public set value(v: number | null) {
        const p = v === null || (v as any) === '' ? null : this.#clp(Number(v));
        this.#val = p;
        this.#exp = true;
        if (this.#in) {
            const pr = this.#num('precision');
            this.#in.value = p === null ? '' : pr !== null && pr >= 0 ? p.toFixed(pr) : String(p);
        }
    }

    #go(dir: 1 | -1): void {
        if (this.hasAttribute('disabled') || this.hasAttribute('readonly')) return;
        const n = this.#clp((this.#val ?? this.#num('min') ?? 0) + dir * this.#stp());
        if (n !== this.#val) {
            this.value = this.#com = n;
            this.dispatch('input', { detail: { value: n } });
            this.dispatch('change', { detail: { value: n } });
        }
    }

    public stepUp(): void {
        this.#go(1);
    }

    public stepDown(): void {
        this.#go(-1);
    }

    public focus(): void {
        this.#in?.focus?.();
    }

    public blur(): void {
        this.#in?.blur?.();
    }

    protected onInit(): void {
        const $in: any = (this.#in = this.shadowRoot.querySelector('input')!);
        if (!this.#exp && this.hasAttribute('value')) this.#val = this.#num('value');
        this.value = this.#com = this.#val;

        const sync = () => {
            if (this.#val !== null) this.value = this.#val;
            $in.disabled = this.hasAttribute('disabled');
            $in.readOnly = this.hasAttribute('readonly');
            const ph = this.getAttribute('placeholder');
            ph !== null ? $in.setAttribute('placeholder', ph) : $in.removeAttribute('placeholder');
        };

        this.data.addAttributeListener('value', () => (this.value = this.#com = this.#num('value')));
        for (const a of ['min', 'max', 'step', 'precision', 'placeholder', 'disabled', 'readonly']) {
            this.data.addAttributeListener(a, sync);
        }

        const commit = (originalEvent: Event) => {
            const r = $in.value.trim();
            const n = r ? Number(r) : null;
            this.value = n === null || Number.isFinite(n) ? n : this.#com;
            if (this.#val !== this.#com) this.dispatch('change', { detail: { value: (this.#com = this.#val), originalEvent } });
        };

        $in.addEventListener('focus', () => ((this.#com = this.#val), this.reflectState('focused', true)));
        $in.addEventListener('blur', (e: Event) => (this.reflectState('focused', false), commit(e)));
        $in.addEventListener('input', (originalEvent: Event) => {
            originalEvent.stopPropagation();
            const r = $in.value.trim();
            if (!r) this.dispatch('input', { detail: { value: (this.#val = null), originalEvent } });
            else if (r !== '-' && !r.endsWith('.')) {
                const n = Number(r);
                if (Number.isFinite(n)) this.dispatch('input', { detail: { value: (this.#val = this.#clp(n)), originalEvent } });
            }
        });
        $in.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') (e.preventDefault(), this.#go(e.key === 'ArrowUp' ? 1 : -1));
            else if (e.key === 'Enter') commit(e);
        });

        this.shadowRoot.querySelectorAll('button').forEach((b, i) => {
            b.addEventListener('pointerdown', (e) => e.preventDefault());
            b.addEventListener('click', () => this.#go(i ? -1 : 1));
        });

        this.shadowRoot.querySelector('i')!.addEventListener('pointerdown', (e: any) => {
            if (!this.hasAttribute('scrub') || this.hasAttribute('disabled') || this.hasAttribute('readonly') || e.button || typeof document === 'undefined' || !document.addEventListener) return;
            e.preventDefault();
            const x0 = e.clientX ?? 0;
            const v0 = this.#val ?? this.#num('min') ?? 0;
            const prev = this.#val;
            this.reflectState('scrubbing', true);
            const mv = (ev: any) => {
                const nx = this.#clp(v0 + Math.round(((ev.clientX ?? 0) - x0) / 4) * this.#stp());
                if (nx !== this.#val) this.dispatch('input', { detail: { value: (this.value = nx) } });
            };
            const up = () => {
                document.removeEventListener('pointermove', mv);
                document.removeEventListener('pointerup', up, true);
                this.reflectState('scrubbing', false);
                if (this.#val !== prev) this.dispatch('change', { detail: { value: (this.#com = this.#val) } });
            };
            document.addEventListener('pointermove', mv, { signal: this.mountSignal });
            document.addEventListener('pointerup', up, { capture: true, signal: this.mountSignal });
        });
        sync();
    }
}

export function defineNumber(): void {
    registerElement('number', NumberElement);
}
