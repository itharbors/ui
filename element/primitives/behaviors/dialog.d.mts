export declare function bindDialog(dialog: HTMLDialogElement, options?: {
    trigger?: HTMLElement;
    closeOnEscape?: boolean;
    closeOnBackdrop?: boolean;
    onClose?: (value: string) => void;
}): { open(): void; close(value?: string): void; dispose(): void };
