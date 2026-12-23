'use strict';

import { ShadowCache, applyStyleLayers, updateStyleEntry } from './shadow-cache';
import type { CachedShadowAsset, CustomStyleEntry } from './shadow-cache';

type ListenerList<F = (v: any, l: any) => void> = Record<PropertyKey, F[] | undefined>;

const mountedByCtor = new WeakMap<Function, Set<BaseElement>>();

export const SafeHTMLElement: typeof HTMLElement =
    typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement);

function cloneVal<V>(v: V): V {
    if (!v || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(cloneVal) as unknown as V;
    if (v instanceof Map) return new Map(Array.from(v, ([k, x]) => [k, cloneVal(x)])) as unknown as V;
    if (v instanceof Set) return new Set(Array.from(v, cloneVal)) as unknown as V;
    if (v instanceof Date) return new Date(+v) as unknown as V;
    if (v instanceof RegExp) return new RegExp(v.source, v.flags) as unknown as V;
    const p = Object.getPrototypeOf(v);
    if (p === Object.prototype || p === null) {
        const o: Record<string, any> = p ? {} : Object.create(null);
        for (const k of Object.keys(v)) o[k] = cloneVal((v as Record<string, any>)[k]);
        return o as V;
    }
    return v;
}

const pushMap = <F>(m: Record<PropertyKey, F[] | undefined>, k: PropertyKey, fn: F) =>
    (m[k] || (m[k] = [])).push(fn);

const pullMap = <F>(m: Record<PropertyKey, F[] | undefined>, k: PropertyKey, fn: F) => {
    const l = m[k];
    const i = l ? l.indexOf(fn) : -1;
    if (i > -1) l!.splice(i, 1);
};

const fireMap = (m: ListenerList, ctx: unknown, k: PropertyKey, v: unknown, l: unknown, from = 0) => {
    const list = m[k];
    if (list) for (const fn of list.slice(from)) fn.call(ctx, v, l);
};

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

    #inited?: boolean;
    #initA?: Set<string> | null;
    #ac?: AbortController | null;
    #disp: Array<() => void> = [];
    #dirty: Set<PropertyKey> = new Set();
    #sched?: boolean;
    #pend?: boolean;
    #raf?: number | null;
    #tok = 0;
    #asset?: CachedShadowAsset | null;
    #iStyle?: CustomStyleEntry | null;
    #am: ListenerList = {};

    constructor() {
        super();
        this.attachShadow?.({ mode: 'open' });
        this.data = new DataManager(
            this,
            this.createDefaultData(),
            (key) => {
                this.#dirty.add(key);
                this.requestRender();
            },
            this.#am,
        );
    }

    protected get mountSignal(): AbortSignal {
        let c = this.#ac;
        return (c || ((c = new AbortController()), c.abort(), c)).signal;
    }

    protected addDisposer(dispose: () => void): void {
        if (typeof dispose === 'function') this.#disp.push(dispose);
    }

    protected applyShadowContent(template: string, style: string, cacheKey?: string): void {
        this.#asset = ShadowCache.applyDynamic(
            cacheKey,
            this.shadowRoot,
            template,
            style,
            this.constructor,
            this.#iStyle,
        );
    }

    protected reflectState(attrName: string, active: boolean): void {
        if (this.hasAttribute(attrName) === active) return;
        if (this.toggleAttribute) this.toggleAttribute(attrName, active);
        else active ? this.setAttribute(attrName, '') : this.removeAttribute(attrName);
    }

    public registerStyle(cssText: string): void {
        this.#iStyle = updateStyleEntry(this.#iStyle, cssText);
        if (this.#inited) this.#syncS();
    }

    public static registerClassStyle(cssText: string): void {
        ShadowCache.setClassStyle(this, cssText);
        mountedByCtor.get(this)?.forEach((inst) => inst.#syncS());
    }

    #syncS(): void {
        if (this.#asset) {
            applyStyleLayers(
                this.shadowRoot,
                this.#asset,
                ShadowCache.getClassStyle(this.constructor),
                this.#iStyle,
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
        if (!this.#inited || !this.isConnected) {
            this.#pend = true;
            return;
        }
        if (this.#sched) return;
        this.#sched = true;
        const tok = ++this.#tok;
        const fn = () => {
            if (!this.#sched || tok !== this.#tok || !this.isConnected) return;
            this.#sched = false;
            this.#raf = null;
            const changed = new Set(this.#dirty) as ReadonlySet<keyof this['defaultData']>;
            this.#dirty.clear();
            this.onRender(changed);
        };
        if (typeof requestAnimationFrame === 'function') this.#raf = requestAnimationFrame(fn);
        else queueMicrotask(fn);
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
        this.#initA?.add(key);
        this.data.emitAttribute(key, value ?? '', legacy ?? '');
    }

    connectedCallback(): void {
        this.#ac = new AbortController();
        let set = mountedByCtor.get(this.constructor);
        if (!set) mountedByCtor.set(this.constructor, (set = new Set()));
        set.add(this);

        if (!this.#inited) {
            this.#asset = ShadowCache.applyStatic(
                this.constructor,
                this.shadowRoot,
                this.HTMLTemplate,
                this.HTMLStyle,
                this.#iStyle,
            );
            const am = this.#am;
            const obs = (this.constructor as typeof BaseElement).observedAttributes || [];
            const pre = obs.map((a) => am[a]?.length || 0);
            const emitted = (this.#initA = new Set<string>());
            this.#inited = true;
            try {
                this.onInit();
            } finally {
                this.#initA = null;
                obs.forEach((a, idx) => {
                    if (this.hasAttribute(a) && !emitted.has(a)) {
                        fireMap(am, this, a, this.getAttribute(a) ?? '', '', pre[idx]);
                    }
                });
            }
        }

        this.onMounted(this.mountSignal);
        if (this.#dirty.size > 0 || this.#pend) {
            this.#pend = false;
            this.requestRender();
        } else {
            this.#syncS();
        }
    }

    disconnectedCallback(): void {
        mountedByCtor.get(this.constructor)?.delete(this);
        if (this.#raf != null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(this.#raf);
        this.#raf = null;
        this.#sched = false;
        this.#tok++;
        this.#ac?.abort();
        this.#ac = null;

        if (this.#disp.length) {
            for (const fn of this.#disp.splice(0).reverse()) fn();
        }
        this.onRemoved();
    }
}

export class DataManager<T extends BaseElement = BaseElement> {
    #root: T;
    public stash: T['defaultData'];
    #pm: ListenerList = {};
    #am: ListenerList;
    #mark?: (k: PropertyKey) => void;

    constructor(
        root: T,
        data: T['defaultData'],
        mark?: (k: PropertyKey) => void,
        am: ListenerList = {},
    ) {
        this.#root = root;
        this.stash = cloneVal(data);
        this.#mark = mark;
        this.#am = am;
    }

    #mutAttr(key: string, nextVal: string, legacy: string, fn: () => void): void {
        const obs = (this.#root.constructor as typeof BaseElement | undefined)?.observedAttributes;
        const isObs = Array.isArray(obs) && obs.includes(key);
        let needEmit = true;
        const prev = this.emitAttribute;
        if (isObs) {
            this.emitAttribute = ((k: string, v: string, l: string) => {
                if (k === key) needEmit = false;
                prev.call(this, k, v, l);
            }) as typeof this.emitAttribute;
        }
        try {
            fn();
        } finally {
            this.emitAttribute = prev;
        }
        if (needEmit) this.emitAttribute(key, nextVal, legacy);
    }

    touchProperty<K extends keyof T['defaultData']>(key: K): void {
        const cur = this.stash[key];
        this.emitProperty(key, cur, cur);
        this.#mark?.(key);
    }

    getProperty<K extends keyof T['defaultData']>(key: K): T['defaultData'][K] {
        return this.stash[key];
    }

    setProperty<K extends keyof T['defaultData']>(key: K, value: T['defaultData'][K]): void {
        const legacy = this.stash[key];
        if (Object.is(legacy, value)) return;
        this.stash[key] = value;
        this.emitProperty(key, value, legacy);
        this.#mark?.(key);
    }

    addPropertyListener<K extends keyof T['defaultData']>(
        key: K,
        handle: (this: T, value: T['defaultData'][K], legacy: T['defaultData'][K]) => void,
    ): void {
        pushMap(this.#pm, key, handle);
    }

    removePropertyListener<K extends keyof T['defaultData']>(
        key: K,
        handle: (this: T, value: T['defaultData'][K], legacy: T['defaultData'][K]) => void,
    ): void {
        pullMap(this.#pm, key, handle);
    }

    emitProperty<K extends keyof T['defaultData']>(
        key: K,
        value: T['defaultData'][K],
        legacy: T['defaultData'][K],
    ): void {
        fireMap(this.#pm, this.#root, key, value, legacy);
    }

    touchAttribute(key: string): void {
        const cur = this.getAttribute(key);
        this.emitAttribute(key, cur, cur);
    }

    getAttribute(key: string): string {
        return this.#root.getAttribute(key) || '';
    }

    setAttribute(key: string, value: string): void {
        const next = String(value);
        const cur = this.#root.getAttribute(key);
        if (cur !== next) this.#mutAttr(key, next, cur ?? '', () => this.#root.setAttribute(key, next));
    }

    removeAttribute(key: string): void {
        if (this.#root.hasAttribute(key)) {
            this.#mutAttr(key, '', this.#root.getAttribute(key) ?? '', () => this.#root.removeAttribute(key));
        }
    }

    addAttributeListener(key: string, handle: (this: T, value: string, legacy: string) => void): void {
        pushMap(this.#am, key, handle);
    }

    removeAttributeListener(key: string, handle: (this: T, value: any, legacy: any) => void): void {
        pullMap(this.#am, key, handle);
    }

    emitAttribute(key: string, value: string, legacy: string): void {
        fireMap(this.#am, this.#root, key, value, legacy);
    }
}
