'use strict';

export type ThemeMode = 'light' | 'dark';

const THEME_STYLE_ATTR = 'data-itharbors-ui-theme';

export const THEME_CSS = /*css*/`
@layer ui-base, ui-themes;

@layer ui-base {
    :root,
    [data-ui-theme="light"] {
        --ui-color-bg: #f5f5f5;
        --ui-color-surface: #ffffff;
        --ui-color-surface-hover: #f0f0f0;
        --ui-color-surface-selected: #e6f4ff;
        --ui-color-grid: #e0e0e0;

        --ui-color-text: #262626;
        --ui-color-text-secondary: #8c8c8c;
        --ui-color-border: #d9d9d9;

        --ui-color-default: var(--ui-color-surface);
        --ui-color-primary: #1677ff;
        --ui-color-success: #00b578;
        --ui-color-danger: #ff3141;
        --ui-color-warn: #ff8f1f;

        --ui-color-default-contrast: var(--ui-color-text);
        --ui-color-primary-contrast: #fff;
        --ui-color-success-contrast: #fff;
        --ui-color-danger-contrast: #fff;
        --ui-color-warn-contrast: #fff;

        --ui-color-default-line: var(--ui-color-border);
        --ui-color-primary-line: var(--ui-color-primary);
        --ui-color-success-line: var(--ui-color-success);
        --ui-color-danger-line: var(--ui-color-danger);
        --ui-color-warn-line: var(--ui-color-warn);

        --ui-size-line: 24;
        --ui-line-height: 24px;
        --ui-size-font: 12;
        --ui-font-size: 12px;
        --ui-size-radius: 4;
        --ui-radius: 4px;
        --ui-anim-duration: .2s;
    }

    [data-ui-theme="dark"] {
        --ui-color-bg: #1f1f1f;
        --ui-color-surface: #2b2b2b;
        --ui-color-surface-hover: #383838;
        --ui-color-surface-selected: #112a45;
        --ui-color-grid: #3a3a3a;

        --ui-color-text: #e5e5e5;
        --ui-color-text-secondary: #a3a3a3;
        --ui-color-border: #434343;

        --ui-color-default: var(--ui-color-surface);
        --ui-color-primary: #1668dc;
        --ui-color-success: #00a870;
        --ui-color-danger: #e34d59;
        --ui-color-warn: #ed7b2f;

        --ui-color-default-contrast: var(--ui-color-text);
        --ui-color-default-line: var(--ui-color-border);
        --ui-color-primary-line: var(--ui-color-primary);
        --ui-color-success-line: var(--ui-color-success);
        --ui-color-danger-line: var(--ui-color-danger);
        --ui-color-warn-line: var(--ui-color-warn);
    }
}
`;

const resolveDoc = (d?: Document) => d ?? (typeof document < 'u' ? document : undefined);

export function ensureThemeInjected(targetDoc?: Document): void {
    const doc = resolveDoc(targetDoc);
    if (!doc?.head || doc.head.querySelector?.(`style[${THEME_STYLE_ATTR}]`)) return;
    const $style = doc.createElement('style');
    $style.setAttribute(THEME_STYLE_ATTR, '');
    $style.textContent = THEME_CSS;
    doc.head.appendChild($style);
}

export function setTheme(mode: ThemeMode, targetDoc?: Document): void {
    const doc = resolveDoc(targetDoc);
    if (!doc?.documentElement) return;
    ensureThemeInjected(doc);
    doc.documentElement.setAttribute('data-ui-theme', mode);
}
