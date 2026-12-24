export interface SplitOptions {
    min?: number;
    max?: number;
    step?: number;
    fastStep?: number;
    reset?: number;
    unit?: '%' | 'px';
    property?: `--${string}`;
    precision?: number;
    onChange?: (value: number) => void;
}
export declare function bindSplit(handle: HTMLElement, initial?: number, options?: SplitOptions): () => void;
