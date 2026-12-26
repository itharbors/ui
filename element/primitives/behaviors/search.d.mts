export type SearchReason = 'api' | 'trigger' | 'input' | 'keyboard' | 'tab' | 'escape' | 'select' | 'outside' | 'disabled';
export interface SearchOptions {
    trigger?: HTMLElement;
    fallbackFocus?: HTMLElement;
    onQuery?: (value: string) => void;
    onSelect?: (id: string, item: HTMLElement) => void;
    onOpenChange?: (open: boolean, reason: SearchReason) => void;
}
export declare function bindSearch(field: HTMLElement & { value: string }, list: HTMLElement, options?: SearchOptions): {
    open(): void; close(): void; refresh(): void; dispose(): void;
};
