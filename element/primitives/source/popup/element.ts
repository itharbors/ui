'use strict';

import { BaseElement, registerElement } from '@itharbors/ui-core';

export type PopupPlacement =
    | 'bottom-start'
    | 'bottom'
    | 'bottom-end'
    | 'top-start'
    | 'top'
    | 'top-end'
    | 'left'
    | 'right';

export type PopupSyncWidth = 'none' | 'min' | 'exact';

export interface RectLike {
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface PopupPositionOptions {
    placement?: PopupPlacement;
    distance?: number;
    skidding?: number;
    flip?: boolean;
    shift?: boolean;
    syncWidth?: PopupSyncWidth;
}

export interface PopupPositionResult {
    top: number;
    left: number;
    placement: PopupPlacement;
    width?: string;
    minWidth?: string;
}

const OPP: Record<string, string> = { bottom: 'top', top: 'bottom', left: 'right', right: 'left' };

export function computePopupPosition(
    anchor: RectLike,
    popup: { width: number; height: number },
    viewport: { width: number; height: number },
    options: PopupPositionOptions = {},
): PopupPositionResult {
    let placement: PopupPlacement = options.placement || 'bottom-start';
    const dist = options.distance ?? 4;
    const skid = options.skidding ?? 0;
    const pw = popup.width || 0;
    const ph = popup.height || 0;
    const vw = viewport.width || 1024;
    const vh = viewport.height || 768;

    let [side, align] = placement.split('-');
    if (options.flip !== false) {
        const sb = vh - (anchor.top + anchor.height + dist);
        const sa = anchor.top - dist;
        const sr = vw - (anchor.left + anchor.width + dist);
        const sl = anchor.left - dist;
        if (
            (side === 'bottom' && sb < ph && sa > sb) ||
            (side === 'top' && sa < ph && sb > sa) ||
            (side === 'right' && sr < pw && sl > sr) ||
            (side === 'left' && sl < pw && sr > sl)
        ) {
            side = OPP[side];
            placement = (align ? `${side}-${align}` : side) as PopupPlacement;
        }
    }

    let top = 0;
    let left = 0;
    const pad = 8;
    if (side === 'bottom' || side === 'top') {
        top = side === 'bottom' ? anchor.top + anchor.height + dist : anchor.top - ph - dist;
        left =
            align === 'start'
                ? anchor.left + skid
                : align === 'end'
                  ? anchor.left + anchor.width - pw + skid
                  : anchor.left + (anchor.width - pw) / 2 + skid;
        if (options.shift !== false && vw > 0) left = Math.max(pad, Math.min(left, Math.max(pad, vw - pw - pad)));
    } else {
        left = side === 'right' ? anchor.left + anchor.width + dist : anchor.left - pw - dist;
        top = anchor.top + (anchor.height - ph) / 2 + skid;
        if (options.shift !== false && vh > 0) top = Math.max(pad, Math.min(top, Math.max(pad, vh - ph - pad)));
    }

    const res: PopupPositionResult = { top: Math.round(top), left: Math.round(left), placement };
    const w = `${Math.round(anchor.width)}px`;
    if (options.syncWidth === 'exact') res.width = w;
    else if (options.syncWidth === 'min') res.minWidth = w;
    return res;
}

const HTML = /*html*/`
<span part="anchor"><slot name="anchor"></slot></span>
<div part="popup" hidden><slot></slot></div>
`;

const STYLE = /*css*/`
:host { display: inline-block; position: relative; }
[hidden] { display: none !important; }
[part="anchor"] { display: inline-flex; width: 100%; }
[part="popup"] { position: fixed; z-index: 9999; margin: 0; inset: auto; border: 0; padding: 0; background: transparent; color: inherit; overflow: visible; box-sizing: border-box; }
`;

export class PopupElement extends BaseElement {
    static get observedAttributes(): string[] {
        return ['open', 'placement', 'distance', 'skidding', 'flip', 'shift', 'sync-width'];
    }

    protected get HTMLTemplate(): string {
        return HTML;
    }

    protected get HTMLStyle(): string {
        return STYLE;
    }

    private $anc: HTMLElement | null = null;
    private $pop: HTMLElement | null = null;
    private extAnc: { getBoundingClientRect(): RectLike } | null = null;
    private clean: (() => void) | null = null;

    public get anchorElement(): { getBoundingClientRect(): RectLike } | null {
        return this.extAnc;
    }

    public set anchorElement(el: { getBoundingClientRect(): RectLike } | null) {
        this.extAnc = el;
        if (this.open) this.reposition();
    }

    public get open(): boolean {
        return this.hasAttribute('open');
    }

    public set open(v: boolean) {
        this.reflectState('open', Boolean(v));
        this.syncOpen();
    }

    private getAnchor(): { getBoundingClientRect(): RectLike } | null {
        if (this.extAnc) return this.extAnc;
        const s = this.shadowRoot.querySelector('slot[name="anchor"]') as HTMLSlotElement | null;
        const els = s && typeof s.assignedElements === 'function' ? s.assignedElements({ flatten: true }) : [];
        return els[0] || this.querySelector('[slot="anchor"]') || this.$anc || this;
    }

    public reposition(): PopupPositionResult | null {
        const $p = this.$pop;
        if (!$p || !this.open) return null;
        const anc = this.getAnchor();
        if (!anc || typeof anc.getBoundingClientRect !== 'function') return null;

        const ar = anc.getBoundingClientRect();
        const sw = (this.getAttribute('sync-width') as PopupSyncWidth) || 'none';
        if (sw === 'exact') $p.style.setProperty('width', `${Math.round(ar.width)}px`);
        else if (sw === 'min') $p.style.setProperty('min-width', `${Math.round(ar.width)}px`);

        const pr = typeof $p.getBoundingClientRect === 'function' ? $p.getBoundingClientRect() : { width: 0, height: 0 };
        const win: any = typeof window !== 'undefined' ? window : {};
        const viewport = win.visualViewport;
        const x = viewport?.offsetLeft || 0;
        const y = viewport?.offsetTop || 0;
        const d = this.getAttribute('distance');
        const sk = this.getAttribute('skidding');

        const res = computePopupPosition(
            { left: ar.left - x, top: ar.top - y, width: ar.width, height: ar.height },
            pr,
            { width: viewport?.width || win.innerWidth, height: viewport?.height || win.innerHeight },
            {
                placement: (this.getAttribute('placement') as PopupPlacement) || 'bottom-start',
                distance: d !== null ? Number(d) : 4,
                skidding: sk !== null ? Number(sk) : 0,
                flip: this.getAttribute('flip') !== 'false',
                shift: this.getAttribute('shift') !== 'false',
                syncWidth: sw,
            },
        );
        res.left += x;
        res.top += y;
        $p.style.setProperty('top', `${res.top}px`);
        $p.style.setProperty('left', `${res.left}px`);
        $p.setAttribute('data-placement', res.placement);
        return res;
    }

    private closeListeners(): void {
        this.clean?.();
        this.clean = null;
    }

    private syncOpen(): void {
        const $p: any = this.$pop;
        if (!$p) return;
        if (this.open) {
            $p.removeAttribute('hidden');
            if (typeof $p.showPopover === 'function') {
                try {
                    if (!$p.hasAttribute('popover')) $p.setAttribute('popover', 'manual');
                    $p.showPopover();
                } catch {}
            }
            this.reposition();
            if (!this.clean && this.isConnected) {
                const fn = () => this.reposition();
                const w = typeof window !== 'undefined' ? window : undefined;
                w?.addEventListener?.('scroll', fn, true);
                w?.addEventListener?.('resize', fn);
                w?.visualViewport?.addEventListener('resize', fn);
                w?.visualViewport?.addEventListener('scroll', fn);
                let ro: ResizeObserver | null = null;
                const a = this.getAnchor() as any;
                if (typeof ResizeObserver !== 'undefined' && a?.tagName) {
                    ro = new ResizeObserver(fn);
                    ro.observe(a);
                }
                this.clean = () => {
                    w?.removeEventListener?.('scroll', fn, true);
                    w?.removeEventListener?.('resize', fn);
                    w?.visualViewport?.removeEventListener('resize', fn);
                    w?.visualViewport?.removeEventListener('scroll', fn);
                    ro?.disconnect();
                };
            }
        } else {
            this.closeListeners();
            if (typeof $p.hidePopover === 'function') {
                try {
                    $p.hidePopover();
                } catch {}
            }
            $p.setAttribute('hidden', '');
        }
    }

    protected onInit(): void {
        this.$anc = this.shadowRoot.querySelector('[part="anchor"]') as HTMLElement;
        this.$pop = this.shadowRoot.querySelector('[part="popup"]') as HTMLElement;
        this.data.addAttributeListener('open', () => this.syncOpen());
        for (const a of ['placement', 'distance', 'skidding', 'flip', 'shift', 'sync-width']) {
            this.data.addAttributeListener(a, () => this.open && this.reposition());
        }
    }

    protected onMounted(): void {
        this.syncOpen();
        this.addDisposer(() => this.closeListeners());
    }
}

export function definePopup(): void {
    registerElement('popup', PopupElement);
}
