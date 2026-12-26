export type PopupReason = 'api' | 'trigger' | 'outside' | 'focusout' | 'escape' | 'dismiss';
export interface PopupBehaviorOptions {
    closeOnEscape?: boolean;
    closeOnOutside?: boolean;
    closeOnFocusOut?: boolean;
    restoreFocus?: boolean;
    fallbackFocus?: HTMLElement;
    beforeClose?: (reason: PopupReason) => boolean | void;
    onOpenChange?: (open: boolean, reason: PopupReason) => void;
}
export declare function bindPopup(
    popup: HTMLElement & { open: boolean },
    kind: 'tooltip' | 'popover' | 'menu',
    options?: PopupBehaviorOptions
): (() => void) & { open(): void; close(): boolean; dispose(): void };
