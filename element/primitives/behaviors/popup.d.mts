export interface PopupBehaviorOptions {
    closeOnEscape?: boolean;
    closeOnOutside?: boolean;
    closeOnFocusOut?: boolean;
    restoreFocus?: boolean;
}
export declare function bindPopup(
    popup: HTMLElement & { open: boolean },
    kind: 'tooltip' | 'popover' | 'menu',
    options?: PopupBehaviorOptions
): () => void;
