export function mountActions(root, bindDialog) {
    const dialog = root.querySelector('dialog');
    const result = root.querySelector('[role="status"]');
    const controller = new AbortController();
    const { signal } = controller;
    const on = (selector, fn) => root.querySelector(selector).addEventListener('click', fn, { signal });
    on('[data-copy]', async () => {
        try {
            await navigator.clipboard.writeText(root.querySelector('code').textContent);
            if (!signal.aborted) result.textContent = '已复制';
        } catch {
            if (!signal.aborted) result.textContent = '复制失败，请手动选择文本';
        }
    });
    const modal = bindDialog(dialog, {
        trigger: root.querySelector('[data-confirm]'),
        onClose(value) {
            result.textContent = value === 'ok' ? '已确认' : '已取消';
        },
    });
    return () => {
        controller.abort();
        modal.dispose();
    };
}
