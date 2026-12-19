'use strict';

export interface CachedShadowAsset {
    t: string;
    s: string;
    sheet: CSSStyleSheet | null;
    tpl: HTMLTemplateElement | null;
}

export interface CustomStyleEntry {
    css: string;
    sheet: CSSStyleSheet | null;
}

const staticCache = new WeakMap<Function, CachedShadowAsset>();
const classStyleCache = new WeakMap<Function, CustomStyleEntry>();
const dynamicCache = new Map<string, CachedShadowAsset>();

export function makeSheet(css: string): CSSStyleSheet | null {
    if (typeof CSSStyleSheet === 'undefined') return null;
    try {
        const s = new CSSStyleSheet();
        return typeof s.replaceSync === 'function' ? (s.replaceSync(css), s) : null;
    } catch {
        return null;
    }
}

function buildAsset(t: string, s: string): CachedShadowAsset {
    let tpl: HTMLTemplateElement | null = null;
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        try {
            const el = document.createElement('template') as HTMLTemplateElement;
            if (el && 'content' in el) {
                el.innerHTML = t;
                if (el.content && typeof el.content.cloneNode === 'function') tpl = el;
            }
        } catch {}
    }
    return { t, s, sheet: makeSheet(s), tpl };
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
        if (cls?.css && cls.sheet) list.push(cls.sheet);
        if (inst?.css && inst.sheet) list.push(inst.sheet);
        root.adoptedStyleSheets = list;
        return true;
    } catch {
        return false;
    }
}

export function syncStyleTag(root: ShadowRoot, attr: string, css: string): void {
    if (typeof document === 'undefined' || typeof root.querySelector !== 'function') return;
    let el = root.querySelector(`style[${attr}]`) as HTMLStyleElement | null;
    if (!css) {
        el?.remove();
        return;
    }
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
    includeBaseFallback = false,
): boolean {
    const ok = syncSheets(root, a.sheet, cls, inst);
    if (!ok) {
        if (includeBaseFallback && a.s) syncStyleTag(root, 'data-itharbors-shadow-style', a.s);
        if (cls) syncStyleTag(root, 'data-ui-class-style', cls.css);
        if (inst) syncStyleTag(root, 'data-ui-instance-style', inst.css);
    }
    return ok;
}

function mount(
    root: ShadowRoot,
    a: CachedShadowAsset,
    cls?: CustomStyleEntry | null,
    inst?: CustomStyleEntry | null,
): void {
    if (a.tpl && typeof root.appendChild === 'function') {
        if (typeof root.replaceChildren === 'function') root.replaceChildren();
        else while (root.firstChild) root.removeChild(root.firstChild);
        applyStyleLayers(root, a, cls, inst, true);
        root.appendChild(a.tpl.content.cloneNode(true));
        return;
    }
    const ok = syncSheets(root, a.sheet, cls, inst);
    root.innerHTML = ok
        ? a.t
        : (a.s ? `<style>${a.s}</style>` : '') +
          (cls?.css ? `<style>${cls.css}</style>` : '') +
          (inst?.css ? `<style>${inst.css}</style>` : '') +
          a.t;
}

export function updateStyleEntry(
    entry: CustomStyleEntry | null | undefined,
    rawCss: string,
): CustomStyleEntry {
    const css = rawCss.trim();
    if (!entry) return { css, sheet: css ? makeSheet(css) : null };
    entry.css = css;
    if (entry.sheet) entry.sheet.replaceSync(css);
    else if (css) entry.sheet = makeSheet(css);
    return entry;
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
        let a = staticCache.get(ctor);
        if (!a || a.t !== t || a.s !== s) staticCache.set(ctor, (a = buildAsset(t, s)));
        mount(root, a, classStyleCache.get(ctor), inst);
        return a;
    }

    static applyDynamic(
        key: string | undefined,
        root: ShadowRoot,
        t: string,
        s: string,
        ctor?: Function,
        inst?: CustomStyleEntry | null,
    ): CachedShadowAsset {
        let a = key ? dynamicCache.get(key) : undefined;
        if (!a || a.t !== t || a.s !== s) {
            a = buildAsset(t, s);
            if (key) dynamicCache.set(key, a);
        }
        mount(root, a, ctor ? classStyleCache.get(ctor) : undefined, inst);
        return a;
    }

    static clearDynamicCache(): void {
        dynamicCache.clear();
    }
}
