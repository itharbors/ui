'use strict';

export type SkinName = 'wireframe' | 'modern' | 'cyber' | 'ide';

export interface SkinDescriptor {
    readonly id: SkinName;
    readonly label: string;
    readonly cssExport: string | null;
    readonly description: string;
}

export const SKIN_ATTR = 'data-ui-skin';

export const UI_SKINS: readonly SkinDescriptor[] = [
    {
        id: 'wireframe',
        label: 'Wireframe',
        cssExport: null,
        description: 'Unobtrusive skeleton wireframe baseline from @itharbors/ui-core.',
    },
    {
        id: 'modern',
        label: 'Modern',
        cssExport: '@itharbors/ui-themes/modern.css',
        description: 'Soft rounded pill geometry, indigo-violet gradients, and diffused focus halos.',
    },
    {
        id: 'cyber',
        label: 'Cyber',
        cssExport: '@itharbors/ui-themes/cyber.css',
        description: 'Zero-radius crisp terminal geometry, monospace typography, and phosphor accents.',
    },
    {
        id: 'ide',
        label: 'IDE',
        cssExport: '@itharbors/ui-themes/ide.css',
        description: 'High-density Web IDE & Inspector workbench skin with 22px controls and 1px precision focus rings.',
    },
];

const VALID_SKINS = new Set<string>(['wireframe', 'modern', 'cyber', 'ide']);

function resolveTargetElement(target?: Element | Document | null): Element | undefined {
    if (target) {
        return 'documentElement' in target ? target.documentElement : target;
    }
    return typeof document < 'u' ? document.documentElement : undefined;
}

export function isValidSkin(value: unknown): value is SkinName {
    return typeof value === 'string' && VALID_SKINS.has(value);
}

export function setSkin(skin: SkinName | null, target?: Element | Document | null): void {
    const el = resolveTargetElement(target);
    if (!el) return;
    if (skin === null) {
        el.removeAttribute(SKIN_ATTR);
        return;
    }
    const normalized: SkinName = isValidSkin(skin) ? skin : 'wireframe';
    el.setAttribute(SKIN_ATTR, normalized);
}

export function getSkin(target?: Element | Document | null): SkinName {
    const el = resolveTargetElement(target);
    const raw = el?.getAttribute?.(SKIN_ATTR);
    return isValidSkin(raw) ? raw : 'wireframe';
}
