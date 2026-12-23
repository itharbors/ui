'use strict';

export interface CachedShadowAsset {
    t: string;
    s: string;
    c: CSSStyleSheet | null;
    p: HTMLTemplateElement | null;
}

export interface CustomStyleEntry {
    s: string;
    c: CSSStyleSheet | null;
}

const staticCache = new WeakMap<Function, CachedShadowAsset>();
const classStyleCache = new WeakMap<Function, CustomStyleEntry>();
const dynamicCache = new Map<string, CachedShadowAsset>();

export function makeSheet(css: string): CSSStyleSheet | null {
    if (typeof CSSStyleSheet > 'u') return null;
    try {
        const s = new CSSStyleSheet();
        return s.replaceSync ? (s.replaceSync(css), s) : null;
    } catch {
        return null;
    }
}

function buildAsset(t: string, s: string): CachedShadowAsset {
    let p: HTMLTemplateElement | null = null;
    if (typeof document < 'u' && typeof document.createElement === 'function') {
        try {
            const el = document.createElement('template');
            if (el && 'content' in el) {
                el.innerHTML = t;
                if (typeof el.content?.cloneNode === 'function') p = el;
            }
        } catch {}
    }
    return { t, s, c: makeSheet(s), p };
}

export function syncSheets(
    root: ShadowRoot,
    base: CSSStyleSheet | null,
    cls?: CustomStyleEntry | null,
    inst?: CustomStyleEntry | null,
): boolean {
    if (!base || !root || !('adoptedStyleSheets' in root)) return false;
    try {
        const list = [base];
        if (cls?.s && cls.c) list.push(cls.c);
        if (inst?.s && inst.c) list.push(inst.c);
        root.adoptedStyleSheets = list;
        return true;
    } catch {
        return false;
    }
}

export function syncStyleTag(root: ShadowRoot, attr: string, css: string): void {
    if (typeof document > 'u' || typeof root.querySelector !== 'function') return;
    let el = root.querySelector(`style[${attr}]`) as HTMLStyleElement | null;
    if (!css) return void el?.remove();
    if (!el) {
        el = document.createElement('style');
        el.setAttribute(attr, '');
        root.appendChild(el);
    }
    el.textContent = css;
}

export function applyStyleLayers(
    root: ShadowRoot,
    a: CachedShadowAsset,
    cls?: CustomStyleEntry | null,
    inst?: CustomStyleEntry | null,
    includeBase = false,
): boolean {
    const ok = syncSheets(root, a.c, cls, inst);
    if (!ok) {
        if (includeBase && a.s) syncStyleTag(root, 'data-itharbors-shadow-style', a.s);
        if (cls) syncStyleTag(root, 'data-ui-class-style', cls.s);
        if (inst) syncStyleTag(root, 'data-ui-instance-style', inst.s);
    }
    return ok;
}

function mount(
    root: ShadowRoot,
    a: CachedShadowAsset,
    cls?: CustomStyleEntry | null,
    inst?: CustomStyleEntry | null,
): void {
    if (a.p && typeof root.appendChild === 'function') {
        if (typeof root.replaceChildren === 'function') root.replaceChildren();
        else while (root.firstChild) root.removeChild(root.firstChild);
        applyStyleLayers(root, a, cls, inst, true);
        root.appendChild(a.p.content.cloneNode(true));
        return;
    }
    const tag = (c?: string) => (c ? `<style>${c}</style>` : '');
    root.innerHTML = syncSheets(root, a.c, cls, inst) ? a.t : tag(a.s) + tag(cls?.s) + tag(inst?.s) + a.t;
}

export function updateStyleEntry(
    entry: CustomStyleEntry | null | undefined,
    rawCss: string,
): CustomStyleEntry {
    const s = rawCss.trim();
    if (!entry) return { s, c: s ? makeSheet(s) : null };
    entry.s = s;
    if (entry.c) entry.c.replaceSync(s);
    else if (s) entry.c = makeSheet(s);
    return entry;
}

function resolveAndMount<K>(
    cache: { get(k: K): CachedShadowAsset | undefined; set(k: K, v: CachedShadowAsset): unknown },
    key: K | undefined,
    root: ShadowRoot,
    t: string,
    s: string,
    ctor?: Function,
    inst?: CustomStyleEntry | null,
): CachedShadowAsset {
    let a = key ? cache.get(key) : undefined;
    if (!a || a.t !== t || a.s !== s) {
        a = buildAsset(t, s);
        if (key) cache.set(key, a);
    }
    mount(root, a, ctor ? classStyleCache.get(ctor) : undefined, inst);
    return a;
}

export class ShadowCache {
    static setClassStyle(ctor: Function, css: string): CustomStyleEntry {
        const e = updateStyleEntry(classStyleCache.get(ctor), css);
        classStyleCache.set(ctor, e);
        return e;
    }

    static getClassStyle(ctor: Function): CustomStyleEntry | undefined {
        return classStyleCache.get(ctor);
    }

    static applyStatic(
        ctor: Function,
        root: ShadowRoot,
        t: string,
        s: string,
        inst?: CustomStyleEntry | null,
    ): CachedShadowAsset {
        return resolveAndMount(staticCache, ctor, root, t, s, ctor, inst);
    }

    static applyDynamic(
        key: string | undefined,
        root: ShadowRoot,
        t: string,
        s: string,
        ctor?: Function,
        inst?: CustomStyleEntry | null,
    ): CachedShadowAsset {
        return resolveAndMount(dynamicCache, key, root, t, s, ctor, inst);
    }

    static clearDynamicCache(): void {
        dynamicCache.clear();
    }
}
