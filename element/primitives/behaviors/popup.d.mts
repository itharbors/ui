export type PopupReason = 'api' | 'keyboard' | 'trigger' | 'outside' | 'focusout' | 'escape' | 'dismiss';
export interface PopupBehaviorOptions {
    /** Milliseconds to retain the inert content after an accepted close. Default 0. */
    exitDuration?: number;
    /** Defer item dismissal until after delegated click handlers. Default false. */
    deferDismiss?: boolean;
    /** Runs after physical hiding, except on disposal or interrupted exit. */
    onAfterClose?: (reason: PopupReason) => void;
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
): (() => void) & { open(): void; close(): boolean; refresh(): void; dispose(): void };
