'use strict';

import { ShadowCache, applyStyleLayers, updateStyleEntry } from './shadow-cache';
import type { CachedShadowAsset, CustomStyleEntry } from './shadow-cache';

const mountedByCtor = new WeakMap<Function, Set<BaseElement>>();

export const SafeHTMLElement: typeof HTMLElement =
    typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

function cloneVal<V>(v: V): V {
    if (!v || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(cloneVal) as unknown as V;
    if (v instanceof Map) return new Map(Array.from(v, ([k, x]) => [k, cloneVal(x)])) as unknown as V;
    if (v instanceof Set) return new Set(Array.from(v, cloneVal)) as unknown as V;
    if (v instanceof Date) return new Date(v.getTime()) as unknown as V;
    if (v instanceof RegExp) return new RegExp(v.source, v.flags) as unknown as V;
    const p = Object.getPrototypeOf(v);
    if (p === Object.prototype || p === null) {
        const o: Record<string, any> = p ? {} : Object.create(null);
        for (const k of Object.keys(v)) o[k] = cloneVal((v as Record<string, any>)[k]);
        return o as V;
    }
    return v;
}

function pushMap<F>(m: Record<PropertyKey, F[] | undefined>, k: PropertyKey, fn: F): void {
    const l = m[k] || (m[k] = []);
    l.push(fn);
}

function pullMap<F>(m: Record<PropertyKey, F[] | undefined>, k: PropertyKey, fn: F): void {
    const l = m[k];
    const i = l ? l.indexOf(fn) : -1;
    if (i !== -1) l!.splice(i, 1);
}

function fireMap(
    m: Record<PropertyKey, Array<(v: any, l: any) => void> | undefined>,
    ctx: unknown,
    k: PropertyKey,
    v: unknown,
    l: unknown,
    fromIdx = 0,
): void {
    const list = m[k];
    if (list) for (const fn of list.slice(fromIdx)) fn.call(ctx, v, l);
}

export class BaseElement extends SafeHTMLElement {
    protected DEBUG = true;

    static get observedAttributes(): string[] {
        return [];
    }

    protected get HTMLTemplate(): string {
        return '';
    }

    protected get HTMLStyle(): string {
        return '';
    }

    get defaultData(): Record<string, any> {
        return {};
    }

    protected createDefaultData(): this['defaultData'] {
        return this.defaultData;
    }

    public data: DataManager<this>;
    public shadowRoot!: ShadowRoot;

    private _inited?: boolean;
    private _initA?: Set<string> | null;
    private _ac?: AbortController | null;
    private _disp: Array<() => void> = [];
    private _dirty: Set<PropertyKey> = new Set();
    private _sched?: boolean;
    private _pend?: boolean;
    private _raf: number | null = null;
    private _tok = 0;
    private _asset?: CachedShadowAsset | null;
    private _iStyle?: CustomStyleEntry | null;

    constructor() {
        super();
        if (typeof this.attachShadow === 'function') this.attachShadow({ mode: 'open' });
        this.data = new DataManager(this, this.createDefaultData());
    }

    protected get mountSignal(): AbortSignal {
        if (!this._ac) {
            const c = new AbortController();
            c.abort();
            return c.signal;
        }
        return this._ac.signal;
    }

    protected addDisposer(dispose: () => void): void {
        if (typeof dispose === 'function') this._disp.push(dispose);
    }

    protected applyShadowContent(template: string, style: string, cacheKey?: string): void {
        this._asset = ShadowCache.applyDynamic(
            cacheKey,
            this.shadowRoot,
            template,
            style,
            this.constructor,
            this._iStyle,
        );
    }

    protected reflectState(attrName: string, active: boolean): void {
        if (this.hasAttribute(attrName) === active) return;
        if (typeof this.toggleAttribute === 'function') this.toggleAttribute(attrName, active);
        else if (active) this.setAttribute(attrName, '');
        else this.removeAttribute(attrName);
    }

    public registerStyle(cssText: string): void {
        this._iStyle = updateStyleEntry(this._iStyle, cssText);
        if (this._inited) this._syncS();
    }

    public static registerClassStyle(cssText: string): void {
        ShadowCache.setClassStyle(this, cssText);
        mountedByCtor.get(this)?.forEach((inst) => inst._syncS());
    }

    /** @internal */
    public _syncS(): void {
        if (this._asset) {
            applyStyleLayers(
                this.shadowRoot,
                this._asset,
                ShadowCache.getClassStyle(this.constructor),
                this._iStyle,
            );
        }
    }

    deepQuerySelector(selector: string) {
        return this.shadowRoot.querySelector(selector);
    }

    deepQueryInternalSelectorAll(selector: string) {
        return this.shadowRoot.querySelectorAll(selector);
    }

    getProperty<K extends keyof this['defaultData']>(key: K): this['defaultData'][K] {
        return this.data.getProperty(key);
    }

    setProperty<K extends keyof this['defaultData']>(key: K, value: this['defaultData'][K]): void {
        this.data.setProperty(key, value);
    }

    public requestRender(): void {
        if (!this._inited || !this.isConnected) {
            this._pend = true;
            return;
        }
        if (this._sched) return;
        this._sched = true;
        const tok = ++this._tok;
        const fn = () => {
            if (!this._sched || tok !== this._tok || !this.isConnected) return;
            this._sched = false;
            this._raf = null;
            const changed = new Set(this._dirty) as ReadonlySet<keyof this['defaultData']>;
            this._dirty.clear();
            this.onRender(changed);
        };
        if (typeof requestAnimationFrame === 'function') this._raf = requestAnimationFrame(fn);
        else queueMicrotask(fn);
    }

    /** @internal */
    public _markD(key: PropertyKey): void {
        this._dirty.add(key);
        this.requestRender();
    }

    dispatch<T = any>(eventName: string, options?: CustomEventInit<T>): boolean {
        return this.dispatchEvent(
            new CustomEvent<T>(eventName, { bubbles: true, cancelable: true, ...options }),
        );
    }

    protected onInit(): void {}
    protected onMounted(_signal: AbortSignal): void {}
    protected onRender(_changedProps: ReadonlySet<keyof this['defaultData']>): void {}
    protected onRemoved(): void {}

    attributeChangedCallback(key: string, legacy: string | null, value: string | null): void {
        if (legacy === value) return;
        this._initA?.add(key);
        this.data.emitAttribute(key, value ?? '', legacy ?? '');
    }

    connectedCallback(): void {
        this._ac = new AbortController();
        let set = mountedByCtor.get(this.constructor);
        if (!set) mountedByCtor.set(this.constructor, (set = new Set()));
        set.add(this);

        if (!this._inited) {
            this._asset = ShadowCache.applyStatic(
                this.constructor,
                this.shadowRoot,
                this.HTMLTemplate,
                this.HTMLStyle,
                this._iStyle,
            );
            const preCounts: Record<string, number> = {};
            const obs = (this.constructor as typeof BaseElement).observedAttributes || [];
            for (const a of obs) preCounts[a] = this.data._amLen(a);

            this._initA = new Set<string>();
            this._inited = true;
            try {
                this.onInit();
            } finally {
                const emitted = this._initA;
                this._initA = null;
                for (const a of obs) {
                    if (this.hasAttribute(a) && !emitted.has(a)) {
                        this.data._emitFrom(a, this.getAttribute(a) ?? '', preCounts[a]);
                    }
                }
            }
        }

        this.onMounted(this.mountSignal);
        if (this._dirty.size > 0 || this._pend) {
            this._pend = false;
            this.requestRender();
        } else {
            this._syncS();
        }
    }

    disconnectedCallback(): void {
        mountedByCtor.get(this.constructor)?.delete(this);
        if (this._raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this._raf);
        this._raf = null;
        this._sched = false;
        this._tok++;
        this._ac?.abort();
        this._ac = null;

        if (this._disp.length > 0) {
            const list = this._disp.splice(0, this._disp.length);
            for (let i = list.length - 1; i >= 0; i--) list[i]();
        }
        this.onRemoved();
    }
}

export class DataManager<T extends BaseElement = BaseElement> {
    private root: T;
    public stash: T['defaultData'];
    private _pm: Record<PropertyKey, Array<(this: T, v: any, l: any) => void> | undefined> = {};
    private _am: Record<string, Array<(this: T, v: string, l: string) => void> | undefined> = {};

    constructor(root: T, data: T['defaultData']) {
        this.root = root;
        this.stash = cloneVal(data);
    }

    private _isObs(key: string): boolean {
        const obs = (this.root.constructor as typeof BaseElement | undefined)?.observedAttributes;
        return Array.isArray(obs) && obs.includes(key);
    }

    touchProperty<K extends keyof T['defaultData']>(key: K): void {
        const cur = this.stash[key];
        this.emitProperty(key, cur, cur);
        this.root._markD(key);
    }

    getProperty<K extends keyof T['defaultData']>(key: K): T['defaultData'][K] {
        return this.stash[key];
    }

    setProperty<K extends keyof T['defaultData']>(key: K, value: T['defaultData'][K]): void {
        const legacy = this.stash[key];
        if (Object.is(legacy, value)) return;
        this.stash[key] = value;
        this.emitProperty(key, value, legacy);
        this.root._markD(key);
    }

    addPropertyListener<K extends keyof T['defaultData']>(
        key: K,
        handle: (this: T, value: T['defaultData'][K], legacy: T['defaultData'][K]) => void,
    ): void {
        pushMap(this._pm, key, handle);
    }

    removePropertyListener<K extends keyof T['defaultData']>(
        key: K,
        handle: (this: T, value: T['defaultData'][K], legacy: T['defaultData'][K]) => void,
    ): void {
        pullMap(this._pm, key, handle);
    }

    emitProperty<K extends keyof T['defaultData']>(
        key: K,
        value: T['defaultData'][K],
        legacy: T['defaultData'][K],
    ): void {
        fireMap(this._pm, this.root, key, value, legacy);
    }

    touchAttribute(key: string): void {
        const cur = this.getAttribute(key);
        this.emitAttribute(key, cur, cur);
    }

    getAttribute(key: string): string {
        return this.root.getAttribute(key) || '';
    }

    private _mutAttr(key: string, nextVal: string, legacy: string, fn: () => void): void {
        if (!this._isObs(key)) {
            fn();
            this.emitAttribute(key, nextVal, legacy);
            return;
        }
        let fired = false;
        const prev = this.emitAttribute;
        this.emitAttribute = ((k: string, v: string, l: string) => {
            if (k === key) fired = true;
            prev.call(this, k, v, l);
        }) as typeof this.emitAttribute;
        try {
            fn();
        } finally {
            this.emitAttribute = prev;
        }
        if (!fired) this.emitAttribute(key, nextVal, legacy);
    }

    setAttribute(key: string, value: string): void {
        const next = String(value);
        const cur = this.root.getAttribute(key);
        if (cur === next) return;
        this._mutAttr(key, next, cur ?? '', () => this.root.setAttribute(key, next));
    }

    removeAttribute(key: string): void {
        if (!this.root.hasAttribute(key)) return;
        const legacy = this.root.getAttribute(key) ?? '';
        this._mutAttr(key, '', legacy, () => this.root.removeAttribute(key));
    }

    addAttributeListener(key: string, handle: (this: T, value: string, legacy: string) => void): void {
        pushMap(this._am, key, handle);
    }

    removeAttributeListener(key: string, handle: (this: T, value: any, legacy: any) => void): void {
        pullMap(this._am, key, handle);
    }

    emitAttribute(key: string, value: string, legacy: string): void {
        fireMap(this._am, this.root, key, value, legacy);
    }

    /** @internal */
    public _amLen(key: string): number {
        return this._am[key]?.length || 0;
    }

    /** @internal */
    public _emitFrom(key: string, val: string, idx: number): void {
        fireMap(this._am, this.root, key, val, '', idx);
    }
}
