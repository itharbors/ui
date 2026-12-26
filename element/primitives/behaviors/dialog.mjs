import { layerFor } from './layers.mjs';

const dialogs = new WeakMap();
export function bindDialog(dialog, {
    trigger, fallbackFocus, closeOnEscape = true, closeOnBackdrop = false, beforeClose, onOpenChange, onClose,
} = {}) {
    dialogs.get(dialog)?.dispose();
    const controller = new AbortController();
    const { signal } = controller;
    const layer = layerFor(dialog);
    let opener, backdrop = false, closing;
    if (dialog.open) layer.show();
    function open(reason = 'api') {
        if (signal.aborted || dialog.open) return;
        const active = dialog.getRootNode().activeElement;
        opener = !active || active === dialog.ownerDocument.body ? trigger : active;
        dialog.returnValue = '';
        layer.show();
        try { dialog.showModal(); }
        catch (error) { layer.hide(); throw error; }
        closing = false;
        onOpenChange?.(true, reason);
    }
    function close(value = '', reason = 'api') {
        if (signal.aborted || !dialog.open || beforeClose?.(reason) === false) return false;
        closing = true;
        layer.hide();
        dialog.close(value);
        onOpenChange?.(false, reason);
        return true;
    }
    function restore() {
        const active = dialog.getRootNode().activeElement;
        if (!active || active === dialog.ownerDocument.body || dialog.contains(active))
            (opener?.isConnected ? opener : fallbackFocus)?.focus({ preventScroll: true });
        opener = null;
    }
    function outside(event) {
        const rect = dialog.getBoundingClientRect();
        return event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom);
    }
    trigger?.addEventListener('click', () => open('trigger'), { signal });
    dialog.addEventListener('keydown', event => {
        if (layer.escape(event) && closeOnEscape) close('', 'escape');
    }, { signal });
    dialog.addEventListener('cancel', event => {
        if (event.defaultPrevented) return;
        event.preventDefault();
        if (layer.top() && closeOnEscape) close('', 'escape');
    }, { signal });
    dialog.addEventListener('close', () => {
        if (dialog.open) return;
        layer.hide();
        restore();
        if (!closing) onOpenChange?.(false, 'native');
        onClose?.(dialog.returnValue);
    }, { signal });
    if (closeOnBackdrop) {
        dialog.addEventListener('pointerdown', e => {
            backdrop = e.button === 0 && outside(e) && layer.top(e);
        }, { signal, capture: true });
        dialog.addEventListener('pointercancel', () => { backdrop = false; }, { signal });
        dialog.addEventListener('click', e => {
            if (backdrop && outside(e)) close('', 'backdrop');
            backdrop = false;
        }, { signal });
    }
    function dispose() {
        if (signal.aborted) return;
        controller.abort();
        layer.hide();
        dialog.close();
        restore();
        dialogs.delete(dialog);
    }
    const binding = { open, close, dispose };
    dialogs.set(dialog, binding);
    return binding;
}
