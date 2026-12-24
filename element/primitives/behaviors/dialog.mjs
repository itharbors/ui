const dialogs = new WeakMap();
export function bindDialog(dialog, {
    trigger, closeOnEscape = true, closeOnBackdrop = false, onClose,
} = {}) {
    dialogs.get(dialog)?.dispose();
    const controller = new AbortController();
    const { signal } = controller;
    let opener, backdrop = false;
    function open() {
        if (signal.aborted || dialog.open) return;
        opener = dialog.getRootNode().activeElement;
        dialog.returnValue = '';
        dialog.showModal();
    }
    function close(value = '') {
        if (!signal.aborted && dialog.open) dialog.close(value);
    }
    function restore() {
        if (opener?.isConnected && dialog.ownerDocument.activeElement === dialog.ownerDocument.body) {
            opener.focus({ preventScroll: true });
        }
        opener = null;
    }
    function outside(event) {
        const rect = dialog.getBoundingClientRect();
        return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom);
    }
    trigger?.addEventListener('click', open, { signal });
    dialog.addEventListener('cancel', event => {
        if (!closeOnEscape) event.preventDefault();
    }, { signal });
    dialog.addEventListener('close', () => {
        if (dialog.open) return;
        restore();
        onClose?.(dialog.returnValue);
    }, { signal });
    if (closeOnBackdrop) {
        dialog.addEventListener('pointerdown', e => { backdrop = e.button === 0 && outside(e); }, { signal });
        dialog.addEventListener('pointercancel', () => { backdrop = false; }, { signal });
        dialog.addEventListener('click', e => {
            if (backdrop && outside(e)) close();
            backdrop = false;
        }, { signal });
    }
    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        dialog.close();
        restore();
        dialogs.delete(dialog);
    }
    const binding = { open, close, dispose };
    dialogs.set(dialog, binding);
    return binding;
}
