import { layerFor } from './layers.mjs';

// Bind one trigger and one content region. The last opened layer owns Escape.
const stacks = new WeakMap();
const bindings = new WeakMap();
export function bindPopup(popup, kind, options = {}) {
    bindings.get(popup)?.dispose();
    const trigger = popup.querySelector(':scope > [slot="anchor"]');
    const content = popup.querySelector(':scope > :not([slot])');
    const doc = popup.ownerDocument;
    const layer = layerFor(popup);
    const { beforeClose, onOpenChange, fallbackFocus } = options;
    const layers = stacks.get(doc) ?? [];
    stacks.set(doc, layers);
    const { closeOnEscape = true, closeOnOutside = true, closeOnFocusOut = true, restoreFocus = true } = options;
    const controller = new AbortController();
    const { signal } = controller;
    const tip = kind === 'tooltip';
    const menu = kind === 'menu';
    const parent = () => bindings.get(popup.parentElement?.closest('v-popup'));
    const items = () => [...content.querySelectorAll('[role="menuitem"]')].filter(item =>
        item.closest('[role="menu"]') === content && !item.matches('[disabled],[aria-disabled="true"]'));
    const listen = (el, event, fn) => el.addEventListener(event, fn, { signal });
    let timer;
    function close(restore = false, reason = 'api', force = false) {
        clearTimeout(timer);
        if (!popup.open && !layers.includes(popup)) return true;
        if (!force && beforeClose?.(reason) === false) return false;
        for (const child of [...layers].reverse()) {
            if (child !== popup && popup.contains(child) && !bindings.get(child)?.close(false, reason, force)) return false;
        }
        layer.hide();
        const index = layers.indexOf(popup);
        if (index >= 0) layers.splice(index, 1);
        popup.open = false;
        if (!tip) trigger.setAttribute('aria-expanded', 'false');
        if (restore && restoreFocus && !tip) (trigger.isConnected ? trigger : fallbackFocus)?.focus();
        if (!force) onOpenChange?.(false, reason);
        return true;
    }
    function open(last = false, reason = 'api') {
        if (signal.aborted) return;
        clearTimeout(timer);
        if (!layers.includes(popup)) {
            popup.open = true;
            layers.push(popup);
            layer.show();
            onOpenChange?.(true, reason);
        }
        if (tip) return;
        trigger.setAttribute('aria-expanded', 'true');
        if (menu) items().at(last ? -1 : 0)?.focus();
        else content.querySelector('[data-initial-focus]')?.focus();
    }
    if (popup.open) open();
    else if (!tip) trigger.setAttribute('aria-expanded', 'false');
    const escape = event => {
        if (popup.open && layer.escape(event) && closeOnEscape) close(true, 'escape');
    };
    listen(popup, 'keydown', escape);
    listen(doc, 'keydown', escape);
    doc.addEventListener('pointerdown', e => {
        if (!popup.open || !layer.top(e) || e.composedPath().includes(popup)) return;
        const nested = layers.some(el => el !== popup && el.contains(popup));
        if (closeOnOutside && !close(nested, 'outside')) e.preventDefault();
        // Firefox can deliver focusout after a child popover has already disappeared.
        if (nested) e.preventDefault();
    }, { signal, capture: true });
    listen(popup, 'focusout', e => {
        if (closeOnFocusOut && layer.top() && !popup.contains(e.relatedTarget) && (!tip || !popup.matches(':hover')))
            close(false, 'focusout');
    });
    if (tip) {
        listen(trigger, 'focus', () => open());
        listen(popup, 'pointerenter', () => {
            clearTimeout(timer);
            timer = setTimeout(open, 250);
        });
        listen(popup, 'pointerleave', () => {
            clearTimeout(timer);
            if (!trigger.matches(':focus')) timer = setTimeout(close, 150);
        });
    } else {
        listen(trigger, 'click', () => popup.open ? close(true, 'trigger') : open(false, 'trigger'));
        listen(content, 'click', e => {
            if (e.target.closest('v-popup') !== popup) return;
            const item = e.target.closest('[data-dismiss], [role="menuitem"]');
            if (!item || item.matches('[aria-disabled="true"]')) return;
            let owner = bindings.get(popup);
            while (owner.menu && owner.parent()?.menu) owner = owner.parent();
            owner.close(true, 'dismiss');
        });
    }
    if (menu) {
        content.addEventListener('click', event => {
            if (event.target.closest('[role="menuitem"]:is([disabled],[aria-disabled="true"])')) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, { signal, capture: true });
        listen(trigger, 'keydown', e => {
            if (e.isComposing || e.keyCode === 229 || e.defaultPrevented) return;
            if (parent()?.menu ? e.key !== 'ArrowRight' : !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
            e.preventDefault();
            open(e.key === 'ArrowUp');
        });
        listen(content, 'keydown', e => {
            if (e.isComposing || e.keyCode === 229 || e.defaultPrevented || e.target.closest('[role="menu"]') !== content) return;
            if (e.key === 'ArrowLeft' && parent()?.menu) {
                e.preventDefault();
                close(true);
                return;
            }
            const list = items();
            const index = list.indexOf(e.target);
            const next = { Home: 0, End: -1, ArrowDown: index + 1, ArrowUp: index - 1 }[e.key];
            if (typeof next !== 'number' || !list.length) return;
            e.preventDefault();
            list.at(next % list.length).focus();
        });
    }
    function dispose() {
        if (bindings.get(popup)?.dispose !== dispose) return;
        controller.abort();
        close(false, 'api', true);
        bindings.delete(popup);
    }
    bindings.set(popup, { dispose, close, parent, menu });
    return Object.assign(dispose, {
        dispose, open: () => open(), close: () => !signal.aborted && close(true),
    });
}
