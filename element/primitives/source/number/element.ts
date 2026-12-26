'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export interface NumberValueDetail {
    value: number | null;
    originalEvent?: Event;
}

const HTML = /*html*/`<div part="base"><i part="prefix"><slot name="prefix"></slot></i><input part="input" inputmode="decimal" /><b part="suffix"><slot name="suffix"></slot></b><aside part="stepper"><button part="step-up" type="button" tabindex="-1">▴</button><button part="step-down" type="button" tabindex="-1">▾</button></aside></div>`;

const STYLE = /*css*/`
:host { display: inline-block; vertical-align: middle; min-width: 110px; }
:host([disabled]) aside, :host([readonly]) aside, :host([controls="false"]) aside { display: none; }
div {
    display: flex; align-items: center; min-height: var(--ui-line-height);
    border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius);
    background: var(--ui-color-surface); color: var(--ui-color-text); font-size: var(--ui-font-size);
    overflow: hidden;
}
:host([focused]) div, :host([scrubbing]) div { outline: 1px solid var(--ui-color-primary); }
:host([invalid]) div { border-color: var(--ui-color-danger); }
:host([disabled]) { opacity: .45; }
:host([disabled]) * { cursor: not-allowed; }
i, b, button { color: var(--ui-color-text-secondary); }
i, b { font: inherit; user-select: none; }
i { padding-left: 6px; }
:host([scrub]:not([disabled]):not([readonly])) i { cursor: ew-resize; }
input, button { flex: 1; border: 0; background: transparent; }
input { min-width: 0; outline: 0; color: inherit; font: inherit; padding: 2px 6px; }
b { padding-right: 6px; }
aside { display: flex; flex-direction: column; align-self: stretch; border-left: 1px solid var(--ui-color-border); }
button { font-size: 9px; padding: 0 5px; cursor: pointer; }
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
    // The mantissa has one integer digit and, for fractional steps, a decimal point.
    const [base, exp] = step.toExponential().split('e');
    const digits = precision ?? Math.max(0, Math.max(0, base.length - 2) - Number(exp));
    const scale = 10 ** digits;
    const rounded = isFinite(raw * scale) ? Math.round(raw * scale) / scale : raw;
    if (min != null && (raw <= min || rounded < min)) return min;
    if (max != null && (raw >= max || rounded > max)) return max;
    return rounded;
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
    #drag?: AbortController;
    #com: number | null = null;

    #num(k: string): number | null {
        const r = this.getAttribute(k)?.trim();
        return r && isFinite(+r) ? +r : null;
    }

    #precision() {
        const n = this.#num('precision');
        return n && (n % 1 || n < 0 || n > 100) ? null : n;
    }

    #stp(): number {
        const s = this.#num('step');
        return s && s > 0 ? s : 1;
    }

    #clp(v: number | string | null): number | null {
        return v == null || v === '' || !isFinite(+v)
            ? null
            : normalizeNumericValue(+v, this.#num('min'), this.#num('max'), this.#precision(), this.#stp());
    }

    public get value(): number | null {
        return this.#val;
    }

    public set value(v: number | null) {
        const p = this.#clp(v);
        // Controlled echoes must not acknowledge an uncommitted edit.
        if (p !== this.#val) this.#com = p;
        this.#write(p);
    }

    #locked() {
        return this.hasAttribute('disabled') || this.hasAttribute('readonly');
    }

    #write(p: number | null) {
        this.#val = p;

        if (this.#in) {
            const fixed = p?.toFixed(this.#precision() ?? 0);
            this.#in.value = fixed && +fixed === p ? fixed : String(p ?? '');
        }
    }

    #change(originalEvent?: Event) {
        if (this.value !== this.#com) this.dispatch('change', { detail: { value: (this.#com = this.value), originalEvent } });
    }

    // Scrubbing always uses the initial value. Discrete steps commit immediately.
    #move(steps: number, from?: number | null) {
        if (this.#locked()) return;
        const prev = this.value;
        const commit = from === undefined;
        if (commit) from = this.#com = prev;
        this.#write(this.#clp((from ?? this.#num('min') ?? 0) + steps * this.#stp()));
        if (prev === this.value) return;
        this.dispatch('input', { detail: { value: this.value } });
        if (commit) this.#change();
    }

    public stepUp(): void {
        this.#move(1);
    }

    public stepDown(): void {
        this.#move(-1);
    }

    public focus(): void {
        this.#in?.focus();
    }

    public blur(): void {
        this.#in?.blur();
    }

    #stop(commit?: boolean) {
        if (!this.#drag) return;
        this.#drag.abort();
        this.#drag = undefined;
        this.reflectState('scrubbing', false);
        if (commit) this.#change();
        else this.#com = this.value;
    }

    protected onRemoved() {
        this.#stop();
    }

    protected onInit(): void {
        const $in = (this.#in = this.shadowRoot.querySelector('input')!);
        const canScrub = () => !this.#locked() && this.hasAttribute('scrub');
        const sync = (value: number | null) => {
            this.value = value;
            if (this.#locked()) this.#com = this.value;
            $in.disabled = this.hasAttribute('disabled');
            $in.readOnly = this.hasAttribute('readonly');
            if (!canScrub()) this.#stop();
            $in.placeholder = this.getAttribute('placeholder') ?? '';
        };

        for (const a of NumberElement.observedAttributes) {
            this.data.addAttributeListener(a, () => sync(a === 'value' ? this.#num(a) : this.value));
        }

        const commit = (originalEvent: Event) => {
            if (this.#drag) return;
            const r = $in.value.trim();
            this.#write(isFinite(+r) ? this.#clp(r) : this.#com);
            this.#change(originalEvent);
        };

        $in.addEventListener('focus', () => ((this.#com = this.value), this.reflectState('focused', true)));
        $in.addEventListener('blur', (e: Event) => (this.reflectState('focused', false), commit(e)));
        $in.addEventListener('input', (originalEvent: Event) => {
            originalEvent.stopPropagation();
            const r = $in.value.trim();
            if (!r.endsWith('.') && isFinite(+r)) {
                this.#val = this.#clp(r);
                this.dispatch('input', { detail: { value: this.#val, originalEvent } });
            }
        });
        $in.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter') commit(e);
            else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                e.preventDefault();
                this.#move(e.key === 'ArrowUp' ? 1 : -1);
            }
        });

        this.shadowRoot.querySelectorAll('button').forEach((b, i) => {
            b.addEventListener('pointerdown', (e) => e.preventDefault());
            b.addEventListener('click', () => this.#move(i ? -1 : 1));
        });

        this.shadowRoot.querySelector('i')!.addEventListener('pointerdown', (e) => {
            if (e.button || this.#drag || !canScrub()) return;
            e.preventDefault();
            const prev = this.#com = this.value;
            this.#drag = new AbortController();
            this.reflectState('scrubbing', true);
            const handle = (ev: PointerEvent) => {
                if (ev.pointerId !== e.pointerId) return;
                if (ev.type === 'pointermove') {
                    this.#move(Math.round((ev.clientX - e.clientX) / 4), prev);
                } else {
                    this.#stop(ev.type === 'pointerup');
                }
            };
            for (const type of ['pointermove', 'pointerup', 'pointercancel', 'lostpointercapture'] as const)
                document.addEventListener(type, handle, { capture: true, signal: this.#drag.signal });
        });
        // BaseElement replays the initial value attribute after onInit.
        sync(this.value);
    }
}

export function defineNumber(): void {
    registerElement('number', NumberElement);
}
