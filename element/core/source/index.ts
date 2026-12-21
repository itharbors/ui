'use strict';

import { BaseElement, DataManager } from './element';
import { ShadowCache } from './shadow-cache';
import { ensureThemeInjected, setTheme, THEME_CSS } from './theme';
import type { ThemeMode } from './theme';

export {
    BaseElement,
    DataManager,
    ShadowCache,
    ensureThemeInjected,
    setTheme,
    THEME_CSS,
};
export type { ThemeMode };

export class CustomElementOption {
    template = '';
    style = '';
    static attrListenList: string[] = [];
    attrs: { [key: string]: (this: BaseElement, value: string, legacy: string) => void } = {};
    data: { [key: string]: string | number | boolean | object } = {};
    methods: { [key: string]: (...args: any[]) => void } = {};
    element: BaseElement;
    constructor(elem: BaseElement) {
        this.element = elem;
    }
}

export function registerElement(name: string, ElementClass: CustomElementConstructor): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    ensureThemeInjected(document);
    if (!window.customElements) return;

    const tag = `v-${name}`;
    const cur = window.customElements.get(tag);
    if (!cur) {
        window.customElements.define(tag, ElementClass);
    } else if (cur !== ElementClass && (ElementClass as any).DEBUG !== false) {
        console.warn(`[@itharbors/ui-core] "${tag}" already registered.`);
    }
}

const COLORS = ['primary', 'success', 'danger', 'warn'] as const;
const DISABLED_CSS = `:host([disabled]){opacity:.4}:host([disabled]),:host([readonly]){cursor:not-allowed}`;

export const style = {
    solid:
        `:host{--background-color:var(--ui-color-default);--font-color:var(--ui-color-default-contrast);--border-color:var(--ui-color-default-line)}` +
        COLORS.map(
            (c) =>
                `:host([color="${c}"]){--background-color:var(--ui-color-${c});--font-color:var(--ui-color-${c}-contrast);--border-color:var(--ui-color-${c}-line)}`,
        ).join('') +
        DISABLED_CSS,

    hollow:
        `:host{--background-color:transparent;--font-color:var(--ui-color-default-contrast);--border-color:var(--ui-color-default-line)}` +
        COLORS.map(
            (c) =>
                `:host([color="${c}"]){--font-color:var(--ui-color-${c});--border-color:var(--ui-color-${c}-line)}`,
        ).join('') +
        DISABLED_CSS,

    line: `:host{display:inline-flex;--line-height:calc(var(--ui-size-line) * 1px);--font-size:calc(var(--ui-size-font) * 1px);--padding-row:calc((var(--ui-size-line) - var(--ui-size-font)) * .8px);--padding-column:calc((var(--ui-size-line) - var(--ui-size-font)) * .2px)}`,
};
