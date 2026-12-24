export declare function bindRovingFocus(group: HTMLElement, options?: {
    orientation?: 'horizontal' | 'vertical';
    wrap?: boolean;
    onMove?: (button: HTMLButtonElement) => void;
}): { refresh(): void; dispose(): void };

export declare function bindToggle(button: HTMLButtonElement, options?: {
    onChange?: (pressed: boolean, button: HTMLButtonElement) => void;
}): () => void;
