const textareas = new WeakMap();
export function bindTextarea(field, { maxHeight = 240 } = {}) {
    textareas.get(field)?.dispose();
    const style = field.style;
    const previous = ['height', 'overflow-y', 'resize', 'box-sizing', 'max-height'].map(key =>
        [key, style.getPropertyValue(key), style.getPropertyPriority(key)]);
    const controller = new AbortController();
    const { signal } = controller;
    let width;
    function refresh() {
        if (signal.aborted || !field.clientWidth) return;
        width = field.clientWidth;
        const scroll = field.scrollTop;
        style.height = 'auto';
        style.overflowY = 'hidden';
        const border = field.offsetHeight - field.clientHeight;
        const needed = field.scrollHeight + border;
        style.height = Math.min(maxHeight, Math.max(field.offsetHeight, needed)) + 'px';
        style.overflowY = needed > field.offsetHeight ? 'auto' : 'hidden';
        field.scrollTop = scroll;
    }
    style.boxSizing = 'border-box';
    style.maxHeight = maxHeight + 'px';
    style.resize = 'none';
    field.addEventListener('input', refresh, { signal });
    field.form?.addEventListener('reset', () => queueMicrotask(refresh), { signal });
    const observer = new ResizeObserver(() => {
        if (field.clientWidth !== width) refresh();
    });
    observer.observe(field);
    refresh();
    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        observer.disconnect();
        for (const [key, value, priority] of previous) style.setProperty(key, value, priority);
        textareas.delete(field);
    }
    const binding = { refresh, dispose };
    textareas.set(field, binding);
    return binding;
}
