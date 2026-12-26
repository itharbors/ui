export declare function bindForm(form: HTMLFormElement): { dispose(): void };
export declare function bindField(field: HTMLElement, options?: {
    label?: HTMLLabelElement;
    description?: HTMLElement;
    error?: HTMLElement;
}): { refresh(): void; dispose(): void };
