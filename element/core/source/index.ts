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
    static attrListenList: string[];
    attrs: { [key: string]: (this: BaseElement, value: string, legacy: string) => void } = {};
    data: { [key: string]: string | number | boolean | object } = {};
    methods: { [key: string]: (...args: any[]) => void } = {};
    element: BaseElement;
    constructor(elem: BaseElement) {
        this.element = elem;
    }
}
CustomElementOption.attrListenList = [];

export function registerElement(name: string, ElementClass: CustomElementConstructor): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    ensureThemeInjected(document);
    const ce = window.customElements;
    if (!ce) return;

    const tag = `v-${name}`;
    const cur = ce.get(tag);
    if (!cur) {
        ce.define(tag, ElementClass);
    } else if (cur !== ElementClass && (ElementClass as any).DEBUG !== false) {
        console.warn(`[@itharbors/ui-core] "${tag}" already registered.`);
    }
}

const COLORS = ['primary', 'success', 'danger', 'warn'] as const;
const mkPreset = (bg: string, fill: boolean) =>
    `:host{--background-color:${bg};--font-color:var(--ui-color-default-contrast);--border-color:var(--ui-color-default-line)}` +
    COLORS.map(
        (c) =>
            `:host([color="${c}"]){${
                fill ? `--background-color:var(--ui-color-${c});--font-color:var(--ui-color-${c}-contrast);` : `--font-color:var(--ui-color-${c});`
            }--border-color:var(--ui-color-${c}-line)}`,
    ).join('') +
    `:host([disabled]){opacity:.4}:host([disabled]),:host([readonly]){cursor:not-allowed}`;

export const style = {
    solid: mkPreset('var(--ui-color-default)', true),
    hollow: mkPreset('transparent', false),
    line: `:host{display:inline-flex;--line-height:calc(var(--ui-size-line) * 1px);--font-size:calc(var(--ui-size-font) * 1px);--padding-row:calc((var(--ui-size-line) - var(--ui-size-font)) * .8px);--padding-column:calc((var(--ui-size-line) - var(--ui-size-font)) * .2px)}`,
};
