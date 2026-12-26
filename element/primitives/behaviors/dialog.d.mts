export type DialogCloseReason = 'api' | 'escape' | 'backdrop';
export declare function bindDialog(dialog: HTMLDialogElement, options?: {
    trigger?: HTMLElement;
    fallbackFocus?: HTMLElement;
    closeOnEscape?: boolean;
    closeOnBackdrop?: boolean;
    beforeClose?: (reason: DialogCloseReason) => boolean | void;
    onOpenChange?: (open: boolean, reason: DialogCloseReason | 'trigger' | 'native') => void;
    onClose?: (value: string) => void;
}): { open(): void; close(value?: string): boolean; dispose(): void };
